import { decodeEntities, htmlToText, safeUrl } from "../text";
import type { Job } from "../types";
import { date, getJson, isRaw, list, money, num, str, type FetchLike } from "./http";

export type BoardProvider = "greenhouse" | "lever" | "lever-eu" | "ashby";
export interface Board { provider: BoardProvider; token: string; company: string }

/** Works out which system runs a careers page from its address. */
export function detectBoard(input: string): Pick<Board, "provider" | "token"> | null {
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(input.trim()) ? input.trim() : `https://${input.trim()}`);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  const first = decodeURIComponent(url.pathname.split("/").filter(Boolean)[0] ?? "");
  const token = url.searchParams.get("for") ?? first;
  if (!/^[\w.\- ]{1,80}$/.test(token)) return null;
  if (/^(job-boards|boards)(\.eu)?\.greenhouse\.io$/.test(host)) return { provider: "greenhouse", token };
  if (host === "jobs.lever.co") return { provider: "lever", token };
  if (host === "jobs.eu.lever.co") return { provider: "lever-eu", token };
  if (host === "jobs.ashbyhq.com") return { provider: "ashby", token };
  return null;
}

const guessWorkplace = (text: string): Job["workplace"] =>
  /\bhybrid\b/i.test(text) ? "hybrid" : /\b(remote|anywhere|worldwide)\b/i.test(text) ? "remote" : "unknown";

export function parseGreenhouse(body: unknown, company: string): Job[] {
  return list(isRaw(body) ? body.jobs : null).filter(isRaw).flatMap((j): Job[] => {
    const url = safeUrl(j.absolute_url);
    if (!url || !str(j.title)) return [];
    const location = isRaw(j.location) ? str(j.location.name) : "";
    return [{
      source: "greenhouse", externalId: String(j.id), title: str(j.title).trim(), company, url, applyUrl: url,
      description: htmlToText(decodeEntities(str(j.content))),
      locationText: location, allowedLocations: null, allowedUtcOffsets: [],
      workplace: guessWorkplace(`${location} ${str(j.title)}`),
      employmentType: null, salary: null, postedAt: date(j.first_published) ?? date(j.updated_at), expiresAt: null,
    }];
  });
}

export function parseLever(body: unknown, company: string): Job[] {
  return list(body).filter(isRaw).flatMap((j): Job[] => {
    const url = safeUrl(j.hostedUrl);
    if (!url || !str(j.text)) return [];
    const c = isRaw(j.categories) ? j.categories : {};
    const all = list(c.allLocations).map(str).filter(Boolean);
    const location = (all.length ? all : [str(c.location)]).filter(Boolean).join(", ");
    const sections = list(j.lists).filter(isRaw).map((l) => `${str(l.text)}\n${htmlToText(str(l.content))}`);
    const pay = isRaw(j.salaryRange) ? j.salaryRange : {};
    const type = str(j.workplaceType);
    return [{
      source: "lever", externalId: str(j.id), title: str(j.text).trim(), company, url, applyUrl: safeUrl(j.applyUrl) ?? url,
      description: [str(j.descriptionPlain), ...sections, str(j.additionalPlain)].filter(Boolean).join("\n\n"),
      locationText: location, allowedLocations: null, allowedUtcOffsets: [],
      workplace: type === "remote" || type === "hybrid" ? type : type === "on-site" || type === "onsite" ? "onsite" : guessWorkplace(location),
      employmentType: str(c.commitment) || null,
      salary: money(num(pay.min), num(pay.max), str(pay.currency), str(pay.interval).replaceAll("-", " ")),
      postedAt: date(j.createdAt), expiresAt: null,
    }];
  });
}

export function parseAshby(body: unknown, company: string): Job[] {
  return list(isRaw(body) ? body.jobs : null).filter(isRaw).flatMap((j): Job[] => {
    const url = safeUrl(j.jobUrl);
    if (!url || !str(j.title) || j.isListed === false) return [];
    const places = [str(j.location), ...list(j.secondaryLocations).filter(isRaw).map((l) => str(l.location))].filter(Boolean);
    const type = str(j.workplaceType).toLowerCase().replace("-", "");
    const pay = isRaw(j.compensation) ? str(j.compensation.compensationTierSummary) : "";
    return [{
      source: "ashby", externalId: str(j.id) || url, title: str(j.title).trim(), company, url, applyUrl: safeUrl(j.applyUrl) ?? url,
      description: str(j.descriptionPlain) || htmlToText(str(j.descriptionHtml)),
      locationText: places.join(", "), allowedLocations: null, allowedUtcOffsets: [],
      workplace: type === "remote" || type === "hybrid" || type === "onsite" ? type : j.isRemote === true ? "remote" : guessWorkplace(places.join(" ")),
      employmentType: str(j.employmentType).replace(/([a-z])([A-Z])/g, "$1 $2") || null,
      salary: pay || null, postedAt: date(j.publishedAt), expiresAt: null,
    }];
  });
}

export async function fetchBoard(board: Board, fetcher: FetchLike = fetch): Promise<Job[]> {
  const token = encodeURIComponent(board.token);
  switch (board.provider) {
    case "greenhouse":
      return parseGreenhouse(await getJson(`https://boards-api.greenhouse.io/v1/boards/${token}/jobs?content=true`, fetcher), board.company);
    case "lever":
    case "lever-eu": {
      const host = board.provider === "lever" ? "api.lever.co" : "api.eu.lever.co";
      return parseLever(await getJson(`https://${host}/v0/postings/${token}?mode=json`, fetcher), board.company);
    }
    case "ashby":
      return parseAshby(await getJson(`https://api.ashbyhq.com/posting-api/job-board/${token}?includeCompensation=true`, fetcher), board.company);
  }
}
