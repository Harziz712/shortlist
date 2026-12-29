import { findSkills, profileSkills } from "./skills";
import type { Bullet, Draft, Experience, Job, Profile, Track } from "./types";

const relevance = (bullet: Bullet, asked: Set<string>) =>
  findSkills(`${bullet.label ?? ""} ${bullet.text}`).filter((s) => asked.has(s)).length;

/** Most relevant first; ties keep the order the person wrote them in. */
function rank(bullets: Bullet[], asked: Set<string>): Bullet[] {
  return bullets
    .map((b, i) => ({ b, i, r: relevance(b, asked) }))
    .sort((x, y) => y.r - x.r || x.i - y.i)
    .map(({ b }) => b);
}

function sentence(bullet: Bullet): string {
  const first = bullet.text.split(/(?<=[a-z\d)])\.\s+(?=[A-Z])/)[0]!.replace(/\.$/, "");
  const lowered = /^[A-Z][a-z]/.test(first) ? first[0]!.toLowerCase() + first.slice(1) : first;
  return `I ${lowered}.`;
}

/**
 * Builds a CV and letter from what is already in the profile. It only selects
 * and reorders, so it cannot add experience the person doesn't have.
 */
export function writeDraft(job: Job, profile: Profile, track: Track): Draft {
  const asked = new Set(findSkills(`${job.title}\n${job.description}`));
  const has = (item: string) => findSkills(item).some((s) => asked.has(s));

  const skills = profile.skills
    .map((g, i) => ({ g: { ...g, items: [...g.items].sort((a, b) => Number(has(b)) - Number(has(a))) }, i, n: g.items.filter(has).length }))
    .sort((a, b) => b.n - a.n || a.i - b.i)
    .map(({ g }) => g);

  const tailor = (e: Experience): Experience => ({ ...e, bullets: rank(e.bullets, asked).slice(0, 5) });
  const experience = profile.experience.map(tailor);
  const projects = profile.projects
    .map((p, i) => ({ p: tailor(p), i, r: p.bullets.reduce((n, b) => n + relevance(b, asked), 0) }))
    .sort((a, b) => b.r - a.r || a.i - b.i)
    .map(({ p }) => p);

  // One proof point per employer reads better than two from the same place.
  const proof = [...profile.experience, ...profile.projects]
    .flatMap((e, order) => rank(e.bullets, asked).slice(0, 1).map((b) => ({ e, b, order, r: relevance(b, asked) })))
    .sort((a, b) => b.r - a.r || a.order - b.order)
    .filter((p, i) => i === 0 || p.r > 0)
    .slice(0, 2)
    .map(({ e, b }) => `${e.intro ?? `At ${e.company}`}, ${sentence(b)}`);

  const mine = profileSkills(profile);
  const shared = [...asked].filter((s) => mine.has(s)).slice(0, 4);
  const which = shared.length > 1 ? "all of which" : "which";
  const list = shared.length > 1 ? `${shared.slice(0, -1).join(", ")} and ${shared.at(-1)}` : shared[0];

  const coverLetter = [
    `Hello ${job.company} team,`,
    `I’d like to apply for the ${job.title} role.${list ? ` It asks for ${list}, ${which} I’ve worked with.` : ""}`,
    proof.join("\n\n"),
    `I work remotely from ${profile.city}, ${profile.country.name} (UTC${profile.utcOffset >= 0 ? "+" : ""}${profile.utcOffset}). ${profile.availability}`.trim(),
    `Thank you for reading. I’d be glad to talk through any of this.`,
    profile.name,
  ].join("\n\n");

  return { summary: track.summary || profile.summary, skills, experience, projects, coverLetter, writtenBy: "template" };
}

/** Skills named in a letter that the CV can't back up. Shown as a warning before approval. */
export function unsupportedClaims(letter: string, profile: Profile, job: Pick<Job, "company" | "title">): string[] {
  const mine = profileSkills(profile);
  const inName = new Set(findSkills(`${job.company} ${job.title}`));
  return findSkills(letter).filter((s) => !mine.has(s) && !inName.has(s));
}
