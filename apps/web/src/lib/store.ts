import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { and, asc, count, desc, eq, gt, gte, inArray, isNull, lt, ne, or } from "drizzle-orm";
import { boards, events, jobs, matches, profiles, tracks, type Status } from "@landoro/db";
import { profileSchema, trackSchema, writeDraft, type Draft, type Profile, type Track } from "@landoro/core";
import { currentUserId, db, ROOT } from "./env";

export interface Account { userId: string; profile: Profile; dailyLimit: number; tracks: Track[] }

const seedSchema = z.object({ profile: profileSchema, tracks: z.array(trackSchema) });

/** On first run, loads data/profile.json if it's there. After that the database is the only source. */
async function seed(userId: string): Promise<boolean> {
  const raw = await readFile(path.join(ROOT, "data/profile.json"), "utf8").catch(() => null);
  if (!raw) return false;
  const start = seedSchema.parse(JSON.parse(raw));
  await saveProfile(userId, start.profile, 20);
  await saveTracks(userId, start.tracks);
  return true;
}

export async function getAccount(): Promise<Account | null> {
  const userId = await currentUserId();
  const d = await db();
  let [row] = await d.select().from(profiles).where(eq(profiles.userId, userId));
  if (!row && (await seed(userId))) [row] = await d.select().from(profiles).where(eq(profiles.userId, userId));
  if (!row) return null;
  const mine = await d.select().from(tracks).where(eq(tracks.userId, userId)).orderBy(asc(tracks.name));
  return { userId, profile: row.data, dailyLimit: row.dailyLimit, tracks: mine };
}

export async function saveProfile(userId: string, data: Profile, dailyLimit: number) {
  const values = { data, dailyLimit, updatedAt: new Date() };
  await (await db()).insert(profiles).values({ userId, ...values }).onConflictDoUpdate({ target: profiles.userId, set: values });
}

export async function saveTracks(userId: string, next: Track[]) {
  await (await db()).transaction(async (tx) => {
    await tx.delete(tracks).where(eq(tracks.userId, userId));
    if (next.length) await tx.insert(tracks).values(next.map((t) => ({ ...t, userId })));
  });
}

export async function listBoards(userId: string) {
  return (await db()).select().from(boards).where(eq(boards.userId, userId)).orderBy(asc(boards.company));
}

const columns = { job: jobs, match: matches };
const stillOpen = () => or(isNull(jobs.expiresAt), gt(jobs.expiresAt, new Date()));

/** Jobs waiting for a decision: allowed, above the track's bar, best first. */
export async function getQueue(account: Account) {
  const passes = account.tracks.filter((t) => t.enabled).map((t) => and(eq(matches.trackId, t.id), gte(matches.score, t.minScore)));
  if (!passes.length) return [];
  return (await db()).select(columns).from(matches).innerJoin(jobs, eq(jobs.id, matches.jobId))
    .where(and(eq(matches.userId, account.userId), eq(matches.status, "new"), ne(matches.verdict, "no"), or(...passes), stillOpen()))
    .orderBy(desc(matches.score), desc(jobs.postedAt)).limit(200);
}

/** Jobs we left out, so the person can check the filter isn't throwing away good ones. */
export async function getFilteredOut(account: Account) {
  const misses = account.tracks.filter((t) => t.enabled).map((t) => and(eq(matches.trackId, t.id), lt(matches.score, t.minScore)));
  return (await db()).select(columns).from(matches).innerJoin(jobs, eq(jobs.id, matches.jobId))
    .where(and(eq(matches.userId, account.userId), eq(matches.status, "new"), or(eq(matches.verdict, "no"), ...misses), stillOpen()))
    .orderBy(desc(matches.score)).limit(200);
}

export async function getMatch(userId: string, jobId: number) {
  const [row] = await (await db()).select(columns).from(matches).innerJoin(jobs, eq(jobs.id, matches.jobId))
    .where(and(eq(matches.userId, userId), eq(matches.jobId, jobId)));
  return row ?? null;
}
export type MatchRow = NonNullable<Awaited<ReturnType<typeof getMatch>>>;

/** The saved draft if there is one, otherwise a fresh one from the profile. */
export function draftFor(account: Account, row: MatchRow): Draft {
  if (row.match.draft) return row.match.draft;
  const track = account.tracks.find((t) => t.id === row.match.trackId) ?? account.tracks[0]!;
  return writeDraft(row.job, account.profile, track);
}

export async function getApplications(userId: string) {
  const sent: Status[] = ["approved", "applied", "interview", "offer", "rejected"];
  return (await db()).select(columns).from(matches).innerJoin(jobs, eq(jobs.id, matches.jobId))
    .where(and(eq(matches.userId, userId), inArray(matches.status, sent))).orderBy(desc(matches.approvedAt));
}

/** Midnight where the person lives, not where the server is. */
export async function approvedToday(account: Account): Promise<number> {
  const offset = account.profile.utcOffset * 3_600_000;
  const local = new Date(Date.now() + offset);
  const midnight = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - offset);
  const [row] = await (await db()).select({ n: count() }).from(matches)
    .where(and(eq(matches.userId, account.userId), gte(matches.approvedAt, midnight)));
  return row?.n ?? 0;
}

export async function updateMatch(userId: string, jobId: number, set: Partial<typeof matches.$inferInsert>) {
  await (await db()).update(matches).set(set).where(and(eq(matches.userId, userId), eq(matches.jobId, jobId)));
}

export async function logEvent(userId: string, kind: string, detail: string, jobId?: number) {
  await (await db()).insert(events).values({ userId, kind, detail, jobId });
}

export async function lastSearch(userId: string) {
  const [row] = await (await db()).select().from(events).where(and(eq(events.userId, userId), eq(events.kind, "search")))
    .orderBy(desc(events.at)).limit(1);
  return row ?? null;
}


/** What happened lately, newest first. */
export async function recentEvents(userId: string, limit = 8) {
  return (await db()).select().from(events).where(eq(events.userId, userId)).orderBy(desc(events.at)).limit(limit);
}
