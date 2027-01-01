import { timingSafeEqual } from "node:crypto";
import { and, asc, eq, isNotNull, isNull, ne, or } from "drizzle-orm";
import { localNow } from "@landoro/core";
import { profiles } from "@landoro/db";
import { findJobs } from "@/lib/discover";
import { db } from "@/lib/env";
import { accountOf } from "@/lib/store";

export const maxDuration = 300;
const BUDGET_MS = 200_000;

function allowed(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const wanted = Buffer.from(`Bearer ${secret}`);
  return given.length === wanted.length && timingSafeEqual(given, wanted);
}

/** Called every hour. Searches for each person whose chosen hour has come and who hasn't been searched for today. */
export async function POST(request: Request) {
  if (!allowed(request)) return new Response("Not allowed", { status: 401 });
  const started = Date.now();
  const d = await db();
  const people = await d.select({ userId: profiles.userId, hour: profiles.searchHour, last: profiles.lastAutoSearch, data: profiles.data })
    .from(profiles).where(isNotNull(profiles.searchHour)).orderBy(asc(profiles.lastAutoSearch));
  let searched = 0;
  for (const p of people) {
    if (Date.now() - started > BUDGET_MS) break; // the rest are picked up next hour
    const now = localNow(p.data.timeZone);
    if (p.last === now.day || now.hour < p.hour!) continue;
    // Claim first, so two overlapping runs can't both search for the same person.
    const claimed = await d.update(profiles).set({ lastAutoSearch: now.day })
      .where(and(eq(profiles.userId, p.userId), or(isNull(profiles.lastAutoSearch), ne(profiles.lastAutoSearch, now.day)))).returning({ id: profiles.userId });
    const account = claimed.length ? await accountOf(p.userId) : null;
    if (!account) continue;
    try {
      await findJobs(account);
      searched++;
    } catch (error) {
      console.error("automatic search failed", error);
    }
  }
  return Response.json({ searched });
}
