import { htmlToText, safeUrl } from "../text";
import type { Job } from "../types";
import { date, getJson, isRaw, list, money, num, str, type FetchLike } from "./http";

/**
 * Docs: https://himalayas.app/api  Terms: https://himalayas.app/terms#api
 * The terms require: apply through applicationLink unchanged, show Himalayas as
 * the source with a link, drop expired jobs, and don't pass jobs to other sites.
 */
const SEARCH = "https://himalayas.app/jobs/api/search";

const placeName = (v: unknown) => (typeof v === "string" ? v : isRaw(v) ? str(v.name) : "");

export function parseHimalayas(body: unknown): Job[] {
  return list(isRaw(body) ? body.jobs : null).filter(isRaw).flatMap((j): Job[] => {
    const applyUrl = safeUrl(j.applicationLink);
    const guid = str(j.guid) || applyUrl;
    if (!applyUrl || !guid || !str(j.title)) return [];
    const places = list(j.locationRestrictions).map(placeName).filter(Boolean);
    return [{
      source: "himalayas",
      externalId: guid,
      title: str(j.title),
      company: str(j.companyName),
      url: safeUrl(j.guid) ?? applyUrl,
      applyUrl,
      description: htmlToText(str(j.description) || str(j.excerpt)),
      locationText: places.length ? places.join(", ") : "Worldwide",
      allowedLocations: places,
      allowedUtcOffsets: list(j.timezoneRestrictions).map(Number).filter(Number.isFinite),
      workplace: "remote",
      employmentType: str(j.employmentType) || null,
      salary: money(num(j.minSalary), num(j.maxSalary), str(j.currency), str(j.salaryPeriod) || "annual"),
      postedAt: date(j.pubDate),
      expiresAt: date(j.expiryDate),
    }];
  });
}

export async function searchHimalayas(
  queries: string[],
  countryCode: string,
  { fetcher = fetch as FetchLike, pages = 2, pauseMs = 1200 } = {},
): Promise<Job[]> {
  const found = new Map<string, Job>();
  let first = true;
  for (const q of queries) {
    for (let page = 1; page <= pages; page++) {
      if (!first) await new Promise((r) => setTimeout(r, pauseMs));
      first = false;
      const params = new URLSearchParams({ q, country: countryCode, sort: "recent", page: String(page) });
      let jobs: Job[];
      try {
        jobs = parseHimalayas(await getJson(`${SEARCH}?${params}`, fetcher));
      } catch (error) {
        if (found.size) return [...found.values()]; // keep what we already have
        throw error;
      }
      if (!jobs.length) break;
      for (const job of jobs) found.set(job.externalId, job);
    }
  }
  return [...found.values()];
}
