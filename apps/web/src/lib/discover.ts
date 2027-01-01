import "server-only";
import { and, eq, inArray, lt, sql } from "drizzle-orm";
import { boards, jobs, matches } from "@landoro/db";
import { bestScore, checkEligibility, dedupeKey, fetchBoard, searchHimalayas, type Job } from "@landoro/core";
import { db } from "./env";
import { sampleJobs } from "./sample";
import { getQueue, listBoards, logEvent, type Account } from "./store";

export interface SearchReport { checked: number; waiting: number; problems: string[] }

function evaluate(job: Job, account: Account) {
  const score = bestScore(job, account.profile, account.tracks);
  if (!score) return null;
  const { verdict, reason } = checkEligibility(job, account.profile);
  return {
    trackId: score.trackId, score: score.total, verdict, verdictReason: reason,
    matchedSkills: score.matchedSkills, missingSkills: score.missingSkills, reasons: score.reasons,
  };
}

async function store(found: Job[], account: Account) {
  const d = await db();
  const unique = [...new Map(found.map((j) => [`${j.source}|${j.externalId}`, j])).values()];
  for (let i = 0; i < unique.length; i += 100) {
    await d.insert(jobs).values(unique.slice(i, i + 100).map((j) => ({ ...j, dedupeKey: dedupeKey(j) }))).onConflictDoUpdate({
      target: [jobs.source, jobs.externalId],
      set: Object.fromEntries(
        (["title", "company", "url", "applyUrl", "description", "locationText", "allowedLocations", "allowedUtcOffsets", "workplace", "employmentType", "salary", "postedAt", "expiresAt", "dedupeKey"] as const)
          .map((k) => [k, sql.raw(`excluded."${jobs[k].name}"`)]),
      ),
    });
  }

  const keys = [...new Set(unique.map(dedupeKey))];
  if (!keys.length) return;
  const seen = await d.select({ key: jobs.dedupeKey, jobId: jobs.id }).from(matches).innerJoin(jobs, eq(jobs.id, matches.jobId))
    .where(and(eq(matches.userId, account.userId), inArray(jobs.dedupeKey, keys)));
  const taken = new Map(seen.map((s) => [s.key, s.jobId]));
  const rows = await d.select().from(jobs).where(inArray(jobs.dedupeKey, keys));
  const fresh: (typeof matches.$inferInsert)[] = [];
  for (const row of rows) {
    if (taken.has(row.dedupeKey)) continue; // already matched, here or on another site
    const result = evaluate(row, account);
    if (!result) continue;
    taken.set(row.dedupeKey, row.id);
    fresh.push({ userId: account.userId, jobId: row.id, ...result });
  }
  for (let i = 0; i < fresh.length; i += 100) await d.insert(matches).values(fresh.slice(i, i + 100)).onConflictDoNothing();
}

/** Re-judges undecided jobs after the profile or tracks change. Decided ones are left alone. */
export async function rematch(account: Account) {
  const d = await db();
  const rows = await d.select({ job: jobs }).from(matches).innerJoin(jobs, eq(jobs.id, matches.jobId))
    .where(and(eq(matches.userId, account.userId), eq(matches.status, "new")));
  for (const { job } of rows) {
    const result = evaluate(job, account);
    if (result) await d.update(matches).set(result).where(and(eq(matches.userId, account.userId), eq(matches.jobId, job.id), eq(matches.status, "new")));
  }
}

/** Each title is two requests to the job site, a second apart. */
const MAX_TITLES = 10;

const running = new Map<string, Promise<SearchReport>>();

/** Two clicks share one search, so we never double the load on a job site. */
export function findJobs(account: Account): Promise<SearchReport> {
  const current = running.get(account.userId);
  if (current) return current;
  const started = run(account).finally(() => running.delete(account.userId));
  running.set(account.userId, started);
  return started;
}

async function run(account: Account): Promise<SearchReport> {
  const problems: string[] = [];
  const found: Job[] = [];
  const gather = async (name: string, work: () => Promise<Job[]>) => {
    try {
      found.push(...(await work()));
    } catch (error) {
      const why = error instanceof Error && !/fetch failed|timeout|aborted/i.test(error.message) ? error.message : "Couldn’t connect";
      problems.push(`${name}: ${why}`);
    }
  };

  if (process.env.LANDORO_DEMO) {
    await gather("Samples", async () => sampleJobs());
  } else {
    const titles = [...new Set(account.tracks.filter((t) => t.enabled).flatMap((t) => t.titles))].slice(0, MAX_TITLES);
    await gather("Himalayas", () => searchHimalayas(titles, account.profile.country.code));
    for (const board of await listBoards(account.userId)) await gather(board.company, () => fetchBoard(board));
  }

  await store(found, account);
  const d = await db();
  // Himalayas asks that expired jobs are removed. Ones the person acted on stay as their own record.
  await d.delete(jobs).where(and(lt(jobs.expiresAt, new Date()),
    sql`not exists (select 1 from ${matches} where ${matches.jobId} = ${jobs.id} and ${matches.status} not in ('new','skipped'))`));

  const report = { checked: found.length, waiting: (await getQueue(account)).length, problems };
  await logEvent(account.userId, "search", JSON.stringify(report));
  return report;
}
