import { describe, expect, it } from "vitest";
import seed from "./fixtures/profile";
import {
  bestScore, checkEligibility, dedupeKey, detectBoard, findSkills, htmlToText, parseAshby, parseGreenhouse, parseHimalayas,
  parseLever, readCvText, requiredYears, utcOffset, searchHimalayas, titleFit, unsupportedClaims, markSkills, writeDraft, type Job, type Profile,
} from "../src";

const { profile, tracks } = seed;
const job = (over: Partial<Job> = {}): Job => ({
  source: "sample", externalId: "1", title: "Frontend Engineer", company: "Acme", url: "https://a.co", applyUrl: "https://a.co/apply",
  description: "React and TypeScript", locationText: "Remote", allowedLocations: null, allowedUtcOffsets: [], workplace: "remote",
  employmentType: null, salary: null, postedAt: new Date(), expiresAt: null, ...over,
});
const verdict = (over: Partial<Job>) => checkEligibility(job(over), profile).verdict;

describe("eligibility from Nigeria", () => {
  it.each([
    ["worldwide listing", { allowedLocations: [] }, "yes"],
    ["Nigeria listed", { allowedLocations: ["Kenya", "Nigeria"] }, "yes"],
    ["Africa listed", { allowedLocations: ["Africa"] }, "yes"],
    ["EMEA in location", { locationText: "Remote, EMEA" }, "yes"],
    ["US listed only", { allowedLocations: ["United States"] }, "no"],
    ["US in location", { locationText: "Remote - US" }, "no"],
    ["US work permit", { allowedLocations: [], description: "You must be authorized to work in the United States." }, "no"],
    ["must live in the UK", { description: "Candidates must be based in the UK." }, "no"],
    ["EU only", { description: "This is an EU-only role." }, "no"],
    ["hires anywhere", { description: "We hire from anywhere." }, "yes"],
    ["says nothing", {}, "unclear"],
    ["customers worldwide isn't hiring worldwide", { description: "Our customers are worldwide." }, "unclear"],
    ["mentions US customers", { description: "We serve clinics in the United States." }, "unclear"],
    ["on-site elsewhere", { workplace: "onsite", locationText: "Berlin" }, "no"],
    ["hybrid in Lagos, Nigeria", { workplace: "hybrid", locationText: "Lagos, Nigeria" }, "yes"],
    ["office with no remote", { workplace: "unknown", locationText: "London" }, "no"],
    ["wrong time zone", { allowedLocations: [], allowedUtcOffsets: [-8, -5] }, "unclear"],
    ["right time zone", { allowedLocations: [], allowedUtcOffsets: [0, 1] }, "yes"],
  ] as [string, Partial<Job>, string][])("%s", (_, over, expected) => expect(verdict(over)).toBe(expected));
});

describe("skills", () => {
  it("doesn't mistake ordinary words for tools", () => {
    expect(findSkills("We make great things and go fast. Take a rest. Express yourself, react quickly, next steps.")).not.toEqual(
      expect.arrayContaining(["Make.com"]));
    expect(findSkills("We make great things and go fast. Take a rest.")).toEqual([]);
  });
  it("finds tools written different ways", () =>
    expect(findSkills("Zapier, Make and Airtable; ReactJS; NodeJS; Postgres; RESTful APIs")).toEqual(
      expect.arrayContaining(["Zapier", "Make.com", "Airtable", "React", "Node.js", "PostgreSQL", "REST APIs"])));
  it("keeps React Native apart from React", () => expect(findSkills("React Native app")).toEqual(["React Native"]));
});

describe("scoring", () => {
  it("treats title variants alike", () => {
    expect(titleFit("Senior Front-End Developer", "Frontend engineer")).toBe(1);
    expect(titleFit("Mechanical Engineer", "Frontend engineer")).toBeLessThan(0.3);
  });
  it("reads years of experience", () => {
    expect(requiredYears("5+ years of professional experience")).toBe(5);
    expect(requiredYears("3-5 years experience")).toBe(3);
    expect(requiredYears("Founded 10 years ago")).toBeNull();
  });
  it("ranks a real fit above a stretch", () => {
    const good = bestScore(job({ description: "React, Next.js, TypeScript, Node.js, PostgreSQL" }), profile, tracks)!;
    const stretch = bestScore(job({ title: "Principal Engineer", description: "Rust, Go, Kubernetes. 10+ years of experience" }), profile, tracks)!;
    expect(good.total).toBeGreaterThan(85);
    expect(stretch.total).toBeLessThan(20);
    expect(good.trackId).toBe("software");
  });
  it("sends automation jobs to the automation track", () =>
    expect(bestScore(job({ title: "Automation Specialist", description: "n8n, Zapier, Airtable" }), profile, tracks)!.trackId).toBe("automation"));
});

describe("drafts", () => {
  const target = job({ title: "Automation Specialist", description: "Zapier, Airtable, Twilio, n8n" });
  const draft = writeDraft(target, profile, tracks[1]!);
  it("only uses bullets that are in the profile", () => {
    const real = new Set([...profile.experience, ...profile.projects].flatMap((e) => e.bullets.map((b) => b.text)));
    for (const b of [...draft.experience, ...draft.projects].flatMap((e) => e.bullets)) expect(real.has(b.text)).toBe(true);
  });
  it("never claims a skill the person lacks", () => {
    expect(draft.coverLetter).toContain("Twilio");
    expect(draft.coverLetter).not.toMatch(/Zapier|Airtable/);
    expect(unsupportedClaims(draft.coverLetter, profile, target)).toEqual([]);
  });
  it("flags claims added by hand", () => expect(unsupportedClaims("I know Kubernetes well.", profile, target)).toEqual(["Kubernetes"]));
});

describe("sources", () => {
  it("reads Himalayas, keeps its apply link and drops unusable rows", () => {
    const [first, ...rest] = parseHimalayas({ jobs: [
      { title: "Dev", companyName: "A", guid: "https://himalayas.app/x", applicationLink: "https://himalayas.app/x/apply", description: "<p>Hi &amp; bye</p>", locationRestrictions: ["Nigeria"], timezoneRestrictions: [1], pubDate: 1_790_000_000, expiryDate: 1_800_000_000, minSalary: 10, maxSalary: 20, currency: "USD" },
      { title: "Bad link", applicationLink: "javascript:alert(1)", guid: "2" }, null,
    ] });
    expect(rest).toHaveLength(0);
    expect(first).toMatchObject({ applyUrl: "https://himalayas.app/x/apply", description: "Hi & bye", allowedLocations: ["Nigeria"], salary: "USD 10–20 annual" });
    expect(first!.postedAt!.getUTCFullYear()).toBe(2026);
  });
  it("searches each title and stops at an empty page", async () => {
    const urls: string[] = [];
    const fetcher = (async (url: string) => {
      urls.push(url);
      const jobs = url.includes("page=1") ? [{ title: "Dev", guid: "g1", applicationLink: "https://himalayas.app/a" }] : [];
      return new Response(JSON.stringify({ jobs }));
    }) as unknown as typeof fetch;
    expect(await searchHimalayas(["a", "b"], "NG", { fetcher, pauseMs: 0, pages: 3 })).toHaveLength(1);
    expect(urls).toHaveLength(4);
    expect(urls[0]).toContain("country=NG");
  });
  it("reads Greenhouse, Lever and Ashby", () => {
    expect(parseGreenhouse({ jobs: [{ id: 1, title: "Dev", absolute_url: "https://job-boards.greenhouse.io/a/1", location: { name: "Remote - US" }, content: "&lt;p&gt;Hi&lt;/p&gt;", updated_at: "2026-12-01T00:00:00Z" }] }, "A")[0])
      .toMatchObject({ description: "Hi", workplace: "remote", locationText: "Remote - US" });
    expect(parseLever([{ id: "x", text: "Dev", hostedUrl: "https://jobs.lever.co/a/x", applyUrl: "https://jobs.lever.co/a/x/apply", workplaceType: "on-site", categories: { location: "Lagos" }, descriptionPlain: "Hi", lists: [{ text: "Do", content: "<li>One</li>" }] }], "A")[0])
      .toMatchObject({ workplace: "onsite", description: "Hi\n\nDo\n• One" });
    expect(parseAshby({ jobs: [{ id: "1", title: "Dev", jobUrl: "https://jobs.ashbyhq.com/a/1", isRemote: true, workplaceType: "Remote", location: "Europe", employmentType: "FullTime" }, { title: "Hidden", jobUrl: "https://x.co", isListed: false }] }, "A"))
      .toMatchObject([{ workplace: "remote", employmentType: "Full Time" }]);
  });
  it("recognises careers pages", () => {
    expect(detectBoard("https://job-boards.greenhouse.io/acme/jobs/1")).toEqual({ provider: "greenhouse", token: "acme" });
    expect(detectBoard("jobs.ashbyhq.com/Acme")).toEqual({ provider: "ashby", token: "Acme" });
    expect(detectBoard("https://evil.com/jobs.lever.co")).toBeNull();
  });
  it("cleans text and spots duplicates", () => {
    expect(htmlToText("<script>x</script><ul><li>A</li><li>B</li></ul>")).toBe("• A\n• B");
    expect(dedupeKey({ company: "Acme, Inc.", title: "Dev" })).toBe(dedupeKey({ company: "ACME", title: "dev" }));
  });
});

describe("highlighting", () => {
  it("marks the exact words and loses no text", () => {
    const text = "Built the checkout in Next.js and TypeScript.";
    const parts = markSkills(text, ["Next.js", "React", "Go"]);
    expect(parts.map((p) => p.text).join("")).toBe(text);
    expect(parts.filter((p) => p.skills.length)).toEqual([{ text: "Next.js", skills: ["Next.js", "React"] }]);
  });
  it("handles empty text", () => expect(markSkills("", ["React"])).toEqual([]));
});

describe("people anywhere", () => {
  const from = (code: string, name: string, timeZone: string) => ({ country: { code, name }, timeZone });
  const check = (who: ReturnType<typeof from>, over: Partial<Job>) => checkEligibility(job(over), who).verdict;
  const us = from("US", "United States", "America/New_York"), de = from("DE", "Germany", "Europe/Berlin"), br = from("BR", "Brazil", "America/Sao_Paulo"), inn = from("IN", "India", "Asia/Kolkata");
  it("knows what each region includes", () => {
    expect(check(us, { locationText: "Remote - US" })).toBe("yes");
    expect(check(us, { description: "You must be authorized to work in the United States." })).not.toBe("no");
    expect(check(de, { allowedLocations: ["European Union"] })).toBe("yes");
    expect(check(de, { locationText: "Remote, EMEA" })).toBe("yes");
    expect(check(br, { locationText: "Remote, LATAM" })).toBe("yes");
    expect(check(inn, { locationText: "Remote (APAC)" })).toBe("yes");
    expect(check(inn, { locationText: "Remote - US" })).toBe("no");
    expect(check(us, { description: "Contact us to apply." })).toBe("unclear");
  });
  it("reads half-hour time zones", () => expect(utcOffset("Asia/Kolkata")).toBe(5.5));
  it("matches skills from the person's own list", () => {
    const nurse: Profile = { ...profile, skills: [{ group: "Skills", items: ["Patient triage"] }], summary: "", experience: [], projects: [] };
    const s = bestScore(job({ title: "Nurse", description: "Patient triage by phone" }), nurse, [{ id: "n", name: "Nurse", titles: ["Nurse"], summary: "", minScore: 0, enabled: true }])!;
    expect(s.matchedSkills).toEqual(["Patient triage"]);
    expect(writeDraft(job(), { ...nurse, skills: [] }, tracks[0]!).coverLetter).not.toMatch(/undefined|\n\n\n/);
  });
});

describe("reading a CV", () => {
  const cv = readCvText([`MARIA SANTOS
Manila, Philippines | maria@example.com | +63 912 345 6789 | linkedin.com/in/mariasantos
Profile
Support lead with 5 years of experience helping online shoppers and training new
staff.
Work Experience
Customer Support Lead
Brightcart, Jan 2021 - Present
• Ran a team of six covering live chat and email in
Zendesk.
• Cut first reply time from 9 hours to 2.
Support Agent at Shoply 2018 – 2020
- Answered 60 tickets a day.
Skills
Zendesk, Intercom, Excel (pivot tables, charts), Tagalog
Education
BA Communication, University of the Philippines, 2018`]);
  it("finds the person", () => expect(cv).toMatchObject({ name: "Maria Santos", email: "maria@example.com", phone: "+63 912 345 6789", city: "Manila", country: { code: "PH" }, yearsExperience: 5, links: [{ url: "https://linkedin.com/in/mariasantos" }] }));
  it("finds the jobs and joins wrapped lines", () => {
    expect(cv.experience.map((e) => [e.title, e.company, e.dates])).toEqual([["Customer Support Lead", "Brightcart", "Jan 2021 - Present"], ["Support Agent", "Shoply", "2018 – 2020"]]);
    expect(cv.experience[0]!.bullets.map((b) => b.text)).toEqual(["Ran a team of six covering live chat and email in Zendesk.", "Cut first reply time from 9 hours to 2."]);
  });
  it("finds skills and keeps brackets together", () => expect(cv.skills).toEqual([{ group: "Skills", items: ["Zendesk", "Intercom", "Excel (pivot tables, charts)", "Tagalog"] }]));
  it("copes with an unreadable layout", () => expect(readCvText(["hello"])).toMatchObject({ name: "", experience: [], country: null }));
});
