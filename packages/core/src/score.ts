import { findSkills, profileSkills } from "./skills";
import type { Job, Profile, Score, Track } from "./types";

const FILLER = new Set(["and", "or", "the", "a", "of", "for", "with", "remote", "senior", "junior", "mid", "level", "sr", "jr", "i", "ii", "iii"]);
const SYNONYMS: Record<string, string> = {
  developer: "engineer", programmer: "engineer", engineering: "engineer", development: "engineer", dev: "engineer",
  specialist: "expert", integrations: "integration", workflows: "workflow", apis: "api",
};

function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/front[\s-]?end/g, "frontend").replace(/back[\s-]?end/g, "backend").replace(/full[\s-]?stack/g, "fullstack")
    .replace(/[^a-z0-9.+#]+/g, " ").trim().split(" ")
    .map((w) => SYNONYMS[w] ?? w)
    .filter((w) => w && !FILLER.has(w));
}

/** 1 when every word of a wanted title appears in the job title. A shared "engineer" alone counts for little. */
export function titleFit(jobTitle: string, wanted: string): number {
  const have = new Set(words(jobTitle));
  const want = words(wanted);
  if (!want.length) return 0;
  const weight = (w: string) => (["engineer", "expert", "manager"].includes(w) ? 0.35 : 1);
  const total = want.reduce((n, w) => n + weight(w), 0);
  return want.reduce((n, w) => n + (have.has(w) ? weight(w) : 0), 0) / total;
}

export function requiredYears(description: string): number | null {
  const found = [...description.matchAll(/\b(\d{1,2})\s*(?:\+|(?:-|–|to)\s*\d{1,2})?\s*\+?\s*(?:years?|yrs?)\b[^.\n]{0,60}\bexperience\b/gi)]
    .map((m) => Number(m[1])).filter((n) => n > 0 && n <= 15);
  return found.length ? Math.max(...found) : null;
}

const LEVELS: [RegExp, number, string][] = [
  [/\b(principal|staff|director|head of|vp|architect)\b/i, 30, "Title is well above your level"],
  [/\b(lead|manager)\b/i, 18, "Leads a team"],
  [/\b(senior|sr\.?)\b/i, 10, "Senior title"],
];

/** Title 45, skills 45, freshness 10, minus penalties for asking more experience than the person has. */
export function scoreJob(job: Job, profile: Profile, track: Track, now = new Date()): Score {
  const reasons: string[] = [];
  const fit = Math.max(...track.titles.map((t) => titleFit(job.title, t)));

  const mine = profileSkills(profile);
  const asked = findSkills(`${job.title}\n${job.description}`);
  const matchedSkills = asked.filter((s) => mine.has(s));
  const missingSkills = asked.filter((s) => !mine.has(s));
  // Posts that name fewer than four skills tell us little, so they can't earn full marks.
  const coverage = asked.length ? matchedSkills.length / Math.max(asked.length, 4) : 0;

  const days = job.postedAt ? (now.getTime() - job.postedAt.getTime()) / 86_400_000 : 30;
  const fresh = days <= 3 ? 10 : days <= 14 ? 6 : days <= 30 ? 3 : 0;

  let total = fit * 45 + coverage * 45 + fresh;

  if (fit >= 0.99) reasons.push("Title is what you’re looking for");
  if (asked.length) reasons.push(`You have ${matchedSkills.length} of the ${asked.length} skills it names`);
  if (days <= 3) reasons.push("Posted in the last 3 days");

  const level = LEVELS.find(([p]) => p.test(job.title));
  // "Account manager" is a level only when the person isn't looking for manager roles.
  if (level && !track.titles.some((t) => level[0].test(t))) {
    total -= level[1];
    reasons.push(level[2]);
  }
  const years = requiredYears(job.description);
  if (years !== null && years > profile.yearsExperience) {
    total -= Math.min(25, (years - profile.yearsExperience) * 5);
    reasons.push(`Asks for ${years} years; you have ${profile.yearsExperience}`);
  }

  return { total: Math.round(Math.min(100, Math.max(0, total))), trackId: track.id, matchedSkills, missingSkills, reasons };
}

export function bestScore(job: Job, profile: Profile, tracks: Track[], now?: Date): Score | null {
  return tracks
    .filter((t) => t.enabled)
    .map((t) => scoreJob(job, profile, t, now))
    .sort((a, b) => b.total - a.total)[0] ?? null;
}
