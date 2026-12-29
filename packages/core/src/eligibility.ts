import type { Eligibility, Job, Profile } from "./types";

const ANYWHERE = /^(worldwide|global|globally|anywhere|international|remote)$/i;
const REGIONS: Record<string, string[]> = {
  NG: ["africa", "west africa", "sub-saharan africa", "emea", "middle east and africa"],
  GH: ["africa", "west africa", "sub-saharan africa", "emea", "middle east and africa"],
  KE: ["africa", "east africa", "sub-saharan africa", "emea", "middle east and africa"],
  ZA: ["africa", "southern africa", "sub-saharan africa", "emea", "middle east and africa"],
};

/** Places that, named beside "remote", mean "only from here". */
const PLACES =
  "(?:the )?(?:U\\.?S\\.?A?\\.?|United States|UK|United Kingdom|Great Britain|EU|European Union|Europe|EEA|Canada|North America|LATAM|Latin America|South America|APAC|Asia|India|Australia|New Zealand|Germany|France|Spain|Portugal|Poland|Netherlands|Ireland|Brazil|Mexico|Argentina|Colombia|Philippines|Singapore|Japan|Israel|Italy|Sweden|Switzerland)";

const RESTRICTED = [
  new RegExp(`\\b(?:must|need to|required to|have to)\\b[^.\\n]{0,40}\\b(?:based|located|reside|residing|live|living)\\b[^.\\n]{0,20}\\b(?:in|within)\\s+(${PLACES})\\b`, "i"),
  new RegExp(`\\b(?:authori[sz]ed|authori[sz]ation|eligible|eligibility|(?:legal )?right)\\s+to\\s+work\\s+(?:lawfully\\s+)?in\\s+(${PLACES})\\b`, "i"),
  new RegExp(`\\bwork authori[sz]ation (?:in|for)\\s+(${PLACES})\\b`, "i"),
  new RegExp(`\\b(${PLACES})[- ](?:only|based (?:candidates|applicants))\\b`, "i"),
  new RegExp(`\\bonly (?:hire|hiring|accept|consider)[^.\\n]{0,50}\\b(?:in|from)\\s+(${PLACES})\\b`, "i"),
];

const OPEN = [
  /\bwork(?:ing)? (?:remotely )?from anywhere\b/i,
  /\b(?:hire|hiring|recruit)\w* (?:people |talent |engineers |candidates )?(?:globally|worldwide|from anywhere|anywhere|in any country)\b/i,
  /\b(?:candidates|applicants|applications)\b[^.\n]{0,40}\b(?:worldwide|globally|from anywhere|from any country|any location)\b/i,
  /\bremote\s*[-–(,:]*\s*(?:worldwide|global|anywhere)\b/i,
  /\b(?:located|based|live) anywhere\b/i,
];

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Can this person actually take this job from where they live?
 * "no" needs evidence. When the post doesn't say, the answer is "unclear", and
 * the person decides.
 */
export function checkEligibility(job: Job, profile: Pick<Profile, "country" | "utcOffset">): Eligibility {
  const { country } = profile;
  const regions = REGIONS[country.code] ?? [];
  const isMine = (place: string) =>
    same(place, country.name) || same(place, country.code) || regions.includes(place.trim().toLowerCase());
  const mentionsMine = (text: string) =>
    new RegExp(`\\b(?:${[country.name, ...regions].join("|")})\\b`, "i").test(text);

  if (job.workplace === "onsite" || job.workplace === "hybrid") {
    const label = job.workplace === "onsite" ? "On-site" : "Hybrid";
    return mentionsMine(job.locationText)
      ? { verdict: "yes", reason: `${label} in ${job.locationText}` }
      : { verdict: "no", reason: `${label} in ${job.locationText || "another country"}` };
  }

  if (job.workplace === "unknown" && job.locationText && !mentionsMine(job.locationText)) {
    return /\bremote(?:ly)?\b/i.test(job.description)
      ? { verdict: "unclear", reason: `Listed in ${job.locationText}, but the post mentions remote work` }
      : { verdict: "no", reason: `Based in ${job.locationText}, with no mention of remote work` };
  }

  if (job.allowedLocations?.length) {
    if (job.allowedLocations.some(isMine)) return { verdict: "yes", reason: `The listing accepts ${country.name}` };
    if (!job.allowedLocations.some((l) => ANYWHERE.test(l.trim()))) {
      const names = job.allowedLocations.slice(0, 3).join(", ");
      const more = job.allowedLocations.length - 3;
      return { verdict: "no", reason: `Only open to ${names}${more > 0 ? ` and ${more} more` : ""}` };
    }
  }

  // The description can be stricter than the location field, so check it before trusting "worldwide".
  if (!mentionsMine(job.locationText)) {
    for (const pattern of RESTRICTED) {
      const hit = job.description.match(pattern);
      if (hit) return { verdict: "no", reason: `The post says: “${hit[0].replace(/\s+/g, " ").trim()}”` };
    }
  }

  const offClock =
    job.allowedUtcOffsets.length > 0 && !job.allowedUtcOffsets.some((o) => Math.abs(o - profile.utcOffset) < 0.01);
  if (offClock) return { verdict: "unclear", reason: "Open by country, but your time zone isn’t on their list" };

  if (mentionsMine(job.locationText)) return { verdict: "yes", reason: `Location says ${job.locationText}` };
  if (job.allowedLocations) return { verdict: "yes", reason: "Open worldwide" };

  if (/\b(worldwide|anywhere|global(?:ly)?)\b/i.test(job.locationText))
    return { verdict: "yes", reason: "Open worldwide" };
  const place = job.locationText.match(new RegExp(`(?<![\\w.])${PLACES}(?!\\w)`, "i"));
  if (place) return { verdict: "no", reason: `Location says ${job.locationText}` };
  if (OPEN.some((p) => p.test(job.description))) return { verdict: "yes", reason: "The post says they hire from anywhere" };

  return { verdict: "unclear", reason: `The post doesn’t say if ${country.name} is accepted` };
}
