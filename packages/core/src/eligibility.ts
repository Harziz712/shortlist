import { utcOffset } from "./time";
import type { Eligibility, Job, Profile } from "./types";

const ANYWHERE = /^(worldwide|global|globally|anywhere|international|remote)$/i;

const EU = "AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE".split(" ");
const CONTINENTS: Record<string, string[]> = {
  africa: "DZ AO BJ BW BF BI CV CM CF TD KM CG CD CI DJ EG GQ ER SZ ET GA GM GH GN GW KE LS LR LY MG MW ML MR MU MA MZ NA NE NG RW ST SN SC SL SO ZA SS SD TZ TG TN UG ZM ZW".split(" "),
  europe: [...EU, ..."AL AD BY BA GB IS XK LI MD MC ME MK NO RU SM RS CH TR UA VA".split(" ")],
  "latin america": "AR BO BR CL CO CR CU DO EC SV GT HN MX NI PA PY PE PR UY VE".split(" "),
  "north america": ["US", "CA", "MX"],
  asia: "AF AM AZ BD BT BN KH CN GE HK IN ID JP KZ KG LA MO MY MV MN MM NP KP PK PH SG KR LK TW TJ TH TL TM UZ VN".split(" "),
  oceania: "AU NZ FJ PG WS TO VU".split(" "),
  "middle east": "BH EG IR IQ IL JO KW LB OM PS QA SA SY AE YE".split(" "),
};
const ALSO_CALLED: Record<string, string[]> = {
  US: ["us", "usa", "u.s.", "u.s.a.", "u.s", "united states", "united states of america"],
  GB: ["uk", "united kingdom", "great britain", "england"],
  AE: ["uae", "united arab emirates"],
};

/** Every name a listing might use for a place that includes this country. */
export function placesIncluding(country: { code: string; name: string }): string[] {
  const inside = Object.entries(CONTINENTS).filter(([, codes]) => codes.includes(country.code)).map(([name]) => name);
  const has = (name: string) => inside.includes(name);
  return [
    country.name.toLowerCase(),
    ...(ALSO_CALLED[country.code] ?? []),
    ...inside,
    ...(EU.includes(country.code) ? ["eu", "european union", "eea"] : []),
    ...(has("europe") || has("africa") || has("middle east") ? ["emea"] : []),
    ...(has("africa") || has("middle east") ? ["middle east and africa", "mea"] : []),
    ...(has("africa") && !["DZ", "EG", "LY", "MA", "TN", "SD"].includes(country.code) ? ["sub-saharan africa"] : []),
    ...(has("asia") || has("oceania") ? ["apac", "asia-pacific", "asia pacific"] : []),
    ...(has("latin america") ? ["latam", "south america"] : []),
    ...(has("north america") || has("latin america") ? ["americas"] : []),
  ];
}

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
export function checkEligibility(job: Job, profile: Pick<Profile, "country" | "timeZone">): Eligibility {
  const { country } = profile;
  const mine = placesIncluding(country);
  const isMine = (place: string) => {
    const p = place.trim().toLowerCase().replace(/^the /, "");
    return mine.includes(p) || same(p, country.code);
  };
  // Short forms such as "US" are matched with their capitals, so "contact us" isn't a country.
  const minePattern = mine.map((m) => m.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const mentionsMine = (text: string) =>
    minePattern.some((m, i) => (mine[i]!.length <= 4 ? new RegExp(`(?<![\\w.])${m.toUpperCase()}(?!\\w)`) : new RegExp(`\\b${m}\\b`, "i")).test(text));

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
      if (hit && !isMine(hit[1]!)) return { verdict: "no", reason: `The post says: “${hit[0].replace(/\s+/g, " ").trim()}”` };
    }
  }

  const offset = utcOffset(profile.timeZone);
  const offClock =
    job.allowedUtcOffsets.length > 0 && !job.allowedUtcOffsets.some((o) => Math.abs(o - offset) < 0.01);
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
