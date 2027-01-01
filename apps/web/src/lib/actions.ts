"use server";

import { revalidatePath } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { extractText, getDocumentProxy } from "unpdf";
import { z } from "zod";
import { boards, STATUSES } from "@landoro/db";
import { COUNTRIES, detectBoard, profileSchema, readCvText, readCvWithAi, trackSchema, writeDraftWithAi, type Profile } from "@landoro/core";
import { requireUser } from "./auth";
import { aiConfig, autoSearchReady, db } from "./env";
import { findJobs, rematch } from "./discover";
import { blankProfile } from "./blank";
import { accountOf, approvedToday, countEvents, draftFor, getAccount, getMatch, listBoards, logEvent, saveProfile, saveTracks, updateMatch } from "./store";

export interface Result { ok: boolean; message: string }
/** A problem worth telling the person about. Anything else is logged and kept vague. */
class Problem extends Error {}
function fail(error: unknown): Result {
  unstable_rethrow(error); // redirects travel as errors
  if (error instanceof Problem) return { ok: false, message: error.message };
  console.error(error);
  return { ok: false, message: "Something went wrong. Try again." };
}
const isDemo = Boolean(process.env.LANDORO_DEMO);

/** AI costs real money per use, so each person gets a fair share a day. */
async function useAi(userId: string) {
  if ((await countEvents(userId, "ai", new Date(Date.now() - 86_400_000))) >= 30) throw new Problem("You’ve used today’s AI writing. It comes back tomorrow.");
  await logEvent(userId, "ai", "");
}

const idSchema = z.coerce.number().int().positive();

async function load(jobId: unknown) {
  const account = await getAccount();
  if (!account) throw new Problem("Finish setup first.");
  const row = await getMatch(account.userId, idSchema.parse(jobId));
  if (!row) throw new Problem("That job is no longer available.");
  return { account, row, userId: account.userId, id: row.job.id };
}

export async function searchNow(): Promise<Result> {
  try {
    const account = await getAccount();
    if (!account) return { ok: false, message: "Finish setup first." };
    if (!isDemo && (await countEvents(account.userId, "search", new Date(Date.now() - 10 * 60_000))))
      return { ok: false, message: "You searched a few minutes ago. New jobs take a while to appear, so try again in 10 minutes." };
    const { checked, waiting, problems } = await findJobs(account);
    revalidatePath("/", "layout");
    const summary = `Checked ${checked} jobs. ${waiting} to review.`;
    return { ok: checked > 0 || !problems.length, message: [summary, ...problems].join(" ") };
  } catch (error) {
    return fail(error);
  }
}

export async function skipJob(jobId: number): Promise<Result> {
  try {
    const { userId, id, row } = await load(jobId);
    if (row.match.status !== "new") return { ok: false, message: "You’ve already decided on this one." };
    await updateMatch(userId, id, { status: "skipped" });
    await logEvent(userId, "skipped", `${row.job.title}, ${row.job.company}`, id);
  } catch (error) {
    return fail(error);
  }
  revalidatePath("/", "layout");
  redirect("/review");
}

export async function saveLetter(jobId: number, letter: string): Promise<Result> {
  try {
    const { account, row, userId, id } = await load(jobId);
    if (row.match.status !== "new") return { ok: false, message: "Approved applications can’t be edited." };
    await updateMatch(userId, id, { draft: { ...draftFor(account, row), coverLetter: z.string().min(1).max(10_000).parse(letter), writtenBy: "you" } });
    revalidatePath("/", "layout");
    return { ok: true, message: "Saved" };
  } catch (error) {
    return fail(error);
  }
}

export async function rewriteWithAi(jobId: number): Promise<Result> {
  try {
    const config = aiConfig();
    if (!config) return { ok: false, message: "Add an API key to turn this on. The README shows where." };
    const { account, row, userId, id } = await load(jobId);
    if (row.match.status !== "new") return { ok: false, message: "Approved applications can’t be edited." };
    const track = account.tracks.find((t) => t.id === row.match.trackId) ?? account.tracks[0];
    if (!track) return { ok: false, message: "Add a job track in Setup first." };
    await useAi(userId);
    await updateMatch(userId, id, { draft: await writeDraftWithAi(config, row.job, account.profile, track) });
    revalidatePath("/", "layout");
    return { ok: true, message: "Rewritten. Read it through before you approve." };
  } catch (error) {
    return fail(error);
  }
}

export async function approveJob(jobId: number, letter: string): Promise<Result> {
  let id: number;
  try {
    const { account, row, userId, id: found } = await load(jobId);
    id = found;
    if (row.match.status !== "new") return { ok: false, message: "You’ve already decided on this one." };
    if ((await approvedToday(account)) >= account.dailyLimit)
      return { ok: false, message: `That’s your limit of ${account.dailyLimit} for today. You can raise it in Setup.` };
    const coverLetter = z.string().trim().min(1, "The letter is empty.").max(10_000).parse(letter);
    await updateMatch(userId, id, { status: "approved", approvedAt: new Date(), draft: { ...draftFor(account, row), coverLetter } });
    await logEvent(userId, "approved", `${row.job.title}, ${row.job.company}`, id);
  } catch (error) {
    return fail(error);
  }
  revalidatePath("/", "layout");
  redirect(`/applications/${id}`);
}

export async function setStatus(jobId: number, status: string): Promise<Result> {
  try {
    const next = z.enum(STATUSES).exclude(["new", "skipped"]).parse(status);
    const { row, userId, id } = await load(jobId);
    if (row.match.status === "new" || row.match.status === "skipped") return { ok: false, message: "Approve this job first." };
    await updateMatch(userId, id, { status: next, appliedAt: next === "approved" ? null : (row.match.appliedAt ?? new Date()) });
    await logEvent(userId, next, `${row.job.title}, ${row.job.company}`, id);
    revalidatePath("/", "layout");
    return { ok: true, message: "Updated" };
  } catch (error) {
    return fail(error);
  }
}

const setupSchema = z.object({ profile: profileSchema, tracks: z.array(trackSchema).min(1).max(8), dailyLimit: z.number().int().min(1).max(100), searchHour: z.number().int().min(0).max(23).nullable() });

export async function saveSetup(input: unknown): Promise<Result> {
  const parsed = setupSchema.safeParse(input);
  if (!parsed.success) {
    const where = parsed.error.issues[0]?.path.join(" › ") ?? "";
    return { ok: false, message: `Something is missing or not valid: ${where}` };
  }
  try {
    const { tracks, dailyLimit, searchHour } = parsed.data;
    const country = COUNTRIES.find((c) => c.code === parsed.data.profile.country.code);
    if (!country) return { ok: false, message: "Choose the country you work from." };
    const profile = { ...parsed.data.profile, country };
    if (!profile.name || !profile.email) return { ok: false, message: "Add your name and email." };
    if (JSON.stringify(parsed.data).length > 200_000) return { ok: false, message: "That’s too much text. Shorten your work history." };
    const userId = (await requireUser()).id;
    await saveProfile(userId, profile, dailyLimit, autoSearchReady() ? searchHour : null);
    await saveTracks(userId, tracks);
    const account = await accountOf(userId);
    if (account) await rematch(account);
    revalidatePath("/", "layout");
    return { ok: true, message: "Saved" };
  } catch (error) {
    return fail(error);
  }
}

export async function readCv(form: FormData): Promise<Result & { profile?: Profile }> {
  try {
    const user = await requireUser();
    const file = form.get("cv");
    if (!(file instanceof File) || !file.size) return { ok: false, message: "Choose a PDF first." };
    if (file.size > 5_000_000) return { ok: false, message: "That file is over 5 MB. Export a smaller PDF." };
    const { text: pages } = await extractText(await getDocumentProxy(new Uint8Array(await file.arrayBuffer())), { mergePages: false });
    const text = pages.join("\n");
    if (text.trim().length < 100) return { ok: false, message: "That PDF has no readable text; it may be a scan. Export it from Word or Google Docs instead." };
    const current = (await accountOf(user.id))?.profile ?? { ...blankProfile, email: user.email };
    const read = readCvText(pages.slice(0, 12));
    const basics: Profile = { ...current, ...read, email: read.email || current.email, country: read.country ?? current.country, links: read.links.length ? read.links : current.links };
    const config = aiConfig();
    if (config) {
      try {
        await useAi(user.id);
        return { ok: true, message: "", profile: await readCvWithAi(config, text, basics) };
      } catch (error) {
        console.error("AI reading failed, using the basic reader", error);
      }
    }
    return { ok: true, message: "", profile: basics };
  } catch (error) {
    return error instanceof Error && /PDF/i.test(error.name + error.message) ? { ok: false, message: "That file isn’t a PDF we can open." } : fail(error);
  }
}

export async function addBoard(_: Result | null, form: FormData): Promise<Result> {
  try {
    const userId = (await requireUser()).id;
    const board = detectBoard(String(form.get("url") ?? ""));
    if (!board) return { ok: false, message: "Paste a link that starts with job-boards.greenhouse.io, jobs.lever.co or jobs.ashbyhq.com." };
    const company = String(form.get("company") ?? "").trim() || board.token;
    if ((await listBoards(userId)).length >= 25) return { ok: false, message: "You can watch up to 25 companies." };
    await (await db()).insert(boards).values({ userId, ...board, company }).onConflictDoNothing();
    revalidatePath("/setup");
    return { ok: true, message: `Added ${company}. It’s included in your next search.` };
  } catch (error) {
    return fail(error);
  }
}

export async function removeBoard(form: FormData): Promise<void> {
  const id = idSchema.parse(form.get("id"));
  await (await db()).delete(boards).where(and(eq(boards.id, id), eq(boards.userId, (await requireUser()).id)));
  revalidatePath("/setup");
}
