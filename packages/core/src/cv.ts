import { COUNTRIES } from "./presets";
import type { Bullet, Experience, Profile } from "./types";

/**
 * Reads a CV without AI. It follows how most CVs are laid out (headings, then
 * "Title | Company | Dates", then points) and only ever copies text. Layouts
 * vary, so the person checks the result before anything is saved.
 */
export type CvDetails = Pick<Profile, "name" | "email" | "phone" | "city" | "links" | "yearsExperience" | "availability" | "summary" | "skills" | "experience" | "projects" | "education" | "certifications"> & {
  country: Profile["country"] | null;
};

type Section = "summary" | "skills" | "experience" | "projects" | "education" | "certifications" | "other";
const HEADINGS: [Section, RegExp][] = [
  ["summary", /^(?:professional |career |executive |personal )?(?:summary|profile|objective|statement)$|^about(?: me)?$/],
  ["skills", /^(?:(?:core|key|technical|professional|relevant|hard|soft)\s+)?(?:skills|competencies|expertise|technologies|tools)(?:\s*(?:&|and)\s*[\w ]+)?$/],
  ["experience", /^(?:(?:professional|work|relevant|employment|career)\s+)?(?:experience|history|employment)$|^employment history$/],
  ["projects", /^(?:(?:selected|personal|key|notable|side|recent)\s+)?projects$/],
  ["education", /^education(?:al background)?(?:\s*(?:&|and)\s*[\w ]+)?$|^academic (?:background|qualifications)$/],
  ["certifications", /^(?:certifications?|certificates|courses|training|licen[sc]es)(?:\s*(?:&|and)\s*[\w ]+)?$/],
  ["other", /^(?:languages|interests|hobbies|references|awards|achievements|volunteering|volunteer experience|publications)$/],
];
const BULLET = /^\s*(?:[•●▪◦‣·∙■□➢✓*–—-]|o(?=\s))\s+/;
const DATE = /\b(?:19|20)\d{2}\b|\b(?:present|current|ongoing)\b/i;
const RANGE = /(?:(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?|\d{1,2}\/)\s*)?(?:19|20)\d{2}\s*(?:-|–|—|to)\s*(?:present|current|now|ongoing|(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s*|\d{1,2}\/)?(?:19|20)\d{2})/i;

function headingOf(line: string): Section | null {
  const clean = line.replace(/[:\s]+$/, "").trim().toLowerCase();
  if (clean.length > 45) return null;
  return HEADINGS.find(([, p]) => p.test(clean))?.[0] ?? null;
}

/** Drops page numbers and the name repeated at the top or bottom of each page. */
function tidyLines(pages: string[]): string[] {
  const split = pages.map((p) => p.split(/\r?\n/).map((l) => l.replace(/[\u00a0\t ]+/g, " ").trim()).filter(Boolean));
  const seen = new Map<string, number>();
  for (const page of split) for (const line of new Set(page)) seen.set(line, (seen.get(line) ?? 0) + 1);
  const repeated = new Set([...seen].filter(([, n]) => pages.length > 1 && n === pages.length).map(([l]) => l));
  const kept = new Set<string>();
  return split.flat().filter((line) => {
    if (/^(?:page )?\d+(?: ?(?:of|\/) ?\d+)?$/i.test(line)) return false;
    if (!repeated.has(line)) return true;
    if (kept.has(line)) return false;
    kept.add(line);
    return true;
  });
}

/** Joins wrapped lines back together, mending words split by a hyphen. */
const join = (a: string, b: string) => (!a ? b : /[A-Za-z]-$/.test(a) ? a + b : `${a} ${b}`);

function paragraphs(lines: string[]): string[] {
  const out: string[] = [];
  let open = false;
  for (const line of lines) {
    const starts = BULLET.test(line) || !open || (/[.!?;]$/.test(out.at(-1)!) && /^["“(]?[A-Z0-9]/.test(line));
    const text = line.replace(BULLET, "");
    if (starts) out.push(text);
    else out[out.length - 1] = join(out.at(-1)!, text);
    open = true;
  }
  return out;
}

let counter = 0;
const newId = (kind: string) => `${kind}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

function toBullet(text: string): Bullet {
  const m = text.match(/^([A-Z][^:.]{3,60}?(?:\([^)]{1,60}\))?): (?=[A-Z])(.+)$/s);
  return m ? { id: newId("b"), label: m[1]!, text: m[2]! } : { id: newId("b"), text };
}

function toRole(header: string): Experience {
  let rest = header;
  const range = rest.match(RANGE)?.[0] ?? "";
  if (range) rest = rest.replace(range, "|");
  const parts = rest.split(/\s*\|\s*|\s+[•·]\s+|\s{3,}/).map((p) => p.replace(/^[,\s–—-]+|[,\s–—-]+$/g, "")).filter(Boolean);
  let [title = header, ...more] = parts;
  if (!more.length) {
    const m = title.match(/^(.+?)(?:\s+(?:at|@)\s+|\s+[–—-]\s+|,\s+)(.+)$/);
    if (m) { title = m[1]!; more = [m[2]!]; }
  }
  return { id: newId("r"), title, company: more.join(", "), dates: range, bullets: [] };
}

function roles(lines: string[], needsDate: boolean): Experience[] {
  const out: Experience[] = [];
  let body: string[] = [];
  const flush = () => {
    const role = out.at(-1);
    if (role) role.bullets = paragraphs(body).map(toBullet);
    body = [];
  };
  let header = false;
  lines.forEach((line, i) => {
    const plain = !BULLET.test(line) && !/[.!?]$/.test(line) && line.length < 130;
    const previousDone = i === 0 || !body.length || /[.!?)]$/.test(lines[i - 1]!);
    const isHeader = plain && previousDone && /^[A-Z0-9]/.test(line) && (RANGE.test(line) || line.includes(" | ") || (!needsDate && i === 0) || (needsDate && DATE.test(line) && line.length < 90));
    if (isHeader) {
      flush();
      // A title on its own line directly above "Company, 2021 – 2023" belongs to the same role.
      out.push(toRole(line));
      header = true;
      return;
    }
    // A header can run on to a second short line, such as "(partner backend)".
    if (header && plain && (/^\(/.test(line) || /\|$/.test(lines[i - 1]!)) && out.length) {
      const role = out.at(-1)!;
      role.company = [role.company, line].filter(Boolean).join(line.startsWith("(") ? " " : ", ");
      header = false;
      return;
    }
    header = false;
    // "Software Engineer" alone, with the dated line next: hold it for that header.
    const next = lines[i + 1];
    if (plain && previousDone && line.length < 70 && next && RANGE.test(next) && !/ \| /.test(next) && !BULLET.test(next)) {
      flush();
      const role = toRole(next);
      out.push({ ...role, title: line, company: [role.title, role.company].filter((p) => p && p !== role.dates).join(", ") });
      lines[i + 1] = "";
      return;
    }
    if (line) body.push(line);
  });
  flush();
  return out.filter((r) => r.title);
}

function skills(lines: string[]): Profile["skills"] {
  const merged: string[] = [];
  for (const raw of lines) {
    const line = raw.replace(BULLET, "");
    if (/^[A-Z][^:,]{1,45}:\s*\S/.test(line) || BULLET.test(raw) || !merged.length) merged.push(line);
    else merged[merged.length - 1] = join(merged.at(-1)!, line);
  }
  const split = (s: string) => s.split(/[,;|•·](?![^(]*\))/).map((x) => x.trim().replace(/\.$/, "")).filter((x) => x && x.length <= 60);
  const groups: Profile["skills"] = [];
  for (const line of merged) {
    const m = line.match(/^([A-Z][^:,]{1,45}):\s*(.+)$/);
    if (m) groups.push({ group: m[1]!, items: split(m[2]!) });
    else {
      const loose = groups.find((g) => g.group === "Skills") ?? (groups.push({ group: "Skills", items: [] }), groups.at(-1)!);
      loose.items.push(...split(line));
    }
  }
  return groups.filter((g) => g.items.length);
}

export function readCvText(pages: string[]): CvDetails {
  const lines = tidyLines(pages);
  const top: string[] = [];
  const found: Partial<Record<Section, string[]>> = {};
  let section: Section | null = null;
  for (const line of lines) {
    const next = headingOf(line);
    if (next) { section = next; found[next] ??= []; continue; }
    if (section) found[section]!.push(line);
    else top.push(line);
  }

  const all = lines.join("\n");
  const head = top.join("\n");
  const email = all.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/)?.[0] ?? "";
  const phone = (head.match(/\+?\(?\d[\d\s().-]{7,17}\d/)?.[0] ?? "").trim();
  const links = [...new Set([...all.matchAll(/(?:https?:\/\/)?(?:www\.)?(?:linkedin\.com\/in|github\.com|gitlab\.com|behance\.net|dribbble\.com)\/[\w\-./%]+/gi)].map((m) => (/^http/i.test(m[0]) ? m[0] : `https://${m[0]}`).replace(/[.,]$/, "")))];
  const nameLine = top.find((l) => /^[\p{L}][\p{L}.'’\- ]{3,60}$/u.test(l) && l.split(" ").length >= 2 && l.split(" ").length <= 6) ?? "";
  const name = nameLine === nameLine.toUpperCase() ? nameLine.toLowerCase().replace(/(^|[\s'’-])\p{L}/gu, (c) => c.toUpperCase()) : nameLine;

  const country = COUNTRIES.filter((c) => new RegExp(`(?<!\\p{L})${c.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?!\\p{L})`, "iu").test(head)).sort((a, b) => b.name.length - a.name.length)[0] ?? null;
  const city = country ? (head.match(new RegExp(`([\\p{L}][\\p{L}.'’ -]{1,40}),\\s*(?:[\\p{L} ]{1,30},\\s*)?${country.name}`, "iu"))?.[1]?.trim() ?? "") : "";
  const years = all.match(/\b(\d{1,2})\+?\s*(?:years|yrs)(?:’|')?\s+(?:of\s+)?[^.\n]{0,40}?experience/i)?.[1];
  const availability = head.match(/^availab\w*:?\s*(.+)$/im)?.[1] ?? "";

  return {
    name, email, phone, city, country, links: links.map((url) => ({ label: url, url })),
    yearsExperience: years ? Number(years) : 0,
    availability: availability ? `Availability: ${availability.replace(/\.$/, "")}.` : "",
    summary: (found.summary ?? []).reduce(join, ""),
    skills: skills(found.skills ?? []),
    experience: roles([...(found.experience ?? [])], true),
    projects: roles([...(found.projects ?? [])], false),
    education: paragraphs(found.education ?? []),
    certifications: (found.certifications ?? []).map((l) => l.replace(BULLET, "")),
  };
}
