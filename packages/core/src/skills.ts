import type { Profile } from "./types";

/**
 * The skills we can recognise in a job post or CV. To teach the matcher a new
 * one, add a line. Plain strings match as whole words, ignoring case; use a
 * RegExp when the name is also an ordinary word (Go, Make, REST).
 */
const LEXICON: Record<string, (string | RegExp)[]> = {
  TypeScript: ["typescript"],
  JavaScript: ["javascript", "es6"],
  Python: ["python"],
  Go: [/\bgolang\b/i, /\bGo\b(?=\s*(?:[,/)]|developer|engineer))/],
  Java: [/\bjava\b(?!\s*script)/i],
  "C#": [/\bC#/, /\.NET\b/],
  PHP: ["php", "laravel"],
  Ruby: ["ruby", "ruby on rails"],
  Rust: [/\bRust\b/],
  SQL: ["sql"],
  React: [/\breact(?:\.?js)?\b(?!\s*native)/i],
  "React Native": ["react native"],
  "Next.js": [/\bnext\.?js\b/i],
  Vue: [/\bvue(?:\.?js)?\b/i, "nuxt"],
  Angular: ["angular"],
  Svelte: ["svelte", "sveltekit"],
  "Tailwind CSS": ["tailwind"],
  "React Query": ["react query", "tanstack query"],
  Redux: ["redux"],
  "Node.js": [/\bnode(?:\.?js)\b/i, /\bNode\b/],
  "Express.js": [/\bexpress\.?js\b/i, /\bExpress\b/],
  NestJS: [/\bnest\.?js\b/i],
  Django: ["django"],
  FastAPI: ["fastapi"],
  GraphQL: ["graphql"],
  "REST APIs": [/\bREST(?:ful)?\b/, /\bREST ?API/],
  Webhooks: ["webhook", "webhooks"],
  PostgreSQL: ["postgresql", "postgres"],
  MySQL: ["mysql"],
  MongoDB: ["mongodb"],
  Prisma: ["prisma"],
  Redis: ["redis"],
  "Socket.io": [/\bsocket\.io\b/i, "websockets", "websocket"],
  AWS: ["aws", "amazon web services"],
  GCP: ["gcp", "google cloud"],
  Azure: ["azure"],
  Docker: ["docker"],
  Kubernetes: ["kubernetes", "k8s"],
  Terraform: ["terraform"],
  Cloudflare: ["cloudflare"],
  Vercel: ["vercel"],
  "CI/CD": [/\bCI\s*\/\s*CD\b/i, "github actions"],
  Playwright: ["playwright"],
  Cypress: ["cypress"],
  Jest: [/\bjest\b/i],
  Figma: ["figma"],
  "Multi-tenant SaaS": ["multi-tenant", "multitenant"],
  "OpenAI API": ["openai"],
  LLMs: [/\bLLMs?\b/, "large language model", "large language models"],
  "AI agents": ["ai agent", "ai agents", "agentic", "voice agent", "voice agents"],
  "Prompt engineering": ["prompt engineering"],
  RAG: [/\bRAG\b/],
  "Retell AI": ["retell"],
  n8n: ["n8n"],
  "Make.com": [/\bmake\.com\b/i, "integromat", /\b(?:Zapier|n8n)\s*(?:,|\/|\bor\b|\band\b|,\s*(?:or|and))\s*Make\b/, /\bMake\s*(?:,|\/|\bor\b|\band\b)\s*(?:Zapier|n8n|Airtable)\b/],
  Zapier: ["zapier"],
  Airtable: ["airtable"],
  Twilio: ["twilio"],
  "WhatsApp API": [/\bwhatsapp\b[\w ]{0,20}\bAPI\b/i],
  GoHighLevel: ["gohighlevel", "go high level", "highlevel"],
  Zoho: ["zoho", "zoho one", "zoho crm"],
  HubSpot: ["hubspot"],
  Salesforce: ["salesforce"],
  CRM: [/\bCRMs?\b/],
  Notion: [/\bNotion\b/],
  "Google Apps Script": ["apps script"],
  "Customer support": ["customer support", "customer service", "customer success"],
  Zendesk: ["zendesk"],
  Intercom: [/\bIntercom\b/],
  Excel: [/\bExcel\b/, "microsoft excel"],
  "Google Sheets": ["google sheets"],
  "Power BI": ["power bi", "powerbi"],
  Tableau: [/\bTableau\b/],
  "Data entry": ["data entry"],
  "Project management": ["project management"],
  Scrum: ["scrum"],
  Jira: ["jira"],
  Trello: ["trello"],
  Asana: [/\bAsana\b/],
  SEO: [/\bSEO\b/],
  "Google Analytics": ["google analytics", "ga4"],
  "Google Ads": ["google ads", "adwords"],
  "Meta Ads": ["meta ads", "facebook ads"],
  "Email marketing": ["email marketing", "mailchimp", "klaviyo"],
  "Social media": ["social media"],
  Copywriting: ["copywriting", "copywriter"],
  "Content writing": ["content writing", "content writer"],
  WordPress: ["wordpress"],
  Shopify: ["shopify"],
  Webflow: ["webflow"],
  Photoshop: ["photoshop"],
  Illustrator: [/\bIllustrator\b/],
  Canva: [/\bCanva\b/],
  "Video editing": ["video editing", "premiere pro", "capcut", "davinci resolve"],
  "User research": ["user research", "ux research"],
  Prototyping: ["prototyping", "prototypes"],
  Bookkeeping: ["bookkeeping", "quickbooks", "xero"],
  Flutter: ["flutter"],
  Swift: [/\bSwift(?:UI)?\b/],
  Kotlin: ["kotlin"],
  Linux: ["linux"],
};

const PATTERNS = Object.entries(LEXICON).map(([name, aliases]) => ({
  name,
  patterns: aliases.map((a) =>
    a instanceof RegExp ? a : new RegExp(`(?<![\\w-])${a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w-])`, "i"),
  ),
}));

export function findSkills(text: string): string[] {
  return PATTERNS.filter(({ patterns }) => patterns.some((p) => p.test(text))).map(({ name }) => name);
}

export function profileText(profile: Profile): string {
  return [
    profile.summary,
    ...profile.skills.flatMap((s) => [s.group, ...s.items]),
    ...[...profile.experience, ...profile.projects].flatMap((e) => [
      e.title,
      e.company,
      ...e.bullets.flatMap((b) => [b.label ?? "", b.text]),
    ]),
    ...profile.certifications,
  ].join("\n");
}

/** Holding a platform on the CV proves the broader skill too. */
const IMPLIES: Record<string, string[]> = {
  GoHighLevel: ["CRM"],
  Zoho: ["CRM"],
  HubSpot: ["CRM"],
  Salesforce: ["CRM"],
  PostgreSQL: ["SQL"],
  TypeScript: ["JavaScript"],
  "Next.js": ["React"],
  "OpenAI API": ["LLMs"],
};

export function profileSkills(profile: Profile): Set<string> {
  const found = new Set(findSkills(profileText(profile)));
  for (const skill of [...found]) for (const extra of IMPLIES[skill] ?? []) found.add(extra);
  for (const skill of ownSkills(profile)) found.add(skill);
  return found;
}

const literal = (name: string) => new RegExp(`(?<![\\w-])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w-])`, "gi");

/** Skills from the person's own list that the lexicon doesn't know, for work we have no special knowledge of. */
function ownSkills(profile: Profile): string[] {
  return [...new Set(profile.skills.flatMap((g) => g.items))].filter((s) => s.length >= 4 && s.length <= 40 && !findSkills(s).length);
}

/** What a job asks for: every skill we recognise, plus anything on the person's own list it mentions. */
export function askedSkills(job: { title: string; description: string }, profile: Profile): string[] {
  const text = `${job.title}\n${job.description}`;
  return [...findSkills(text), ...ownSkills(profile).filter((s) => literal(s).test(text))];
}

export interface Segment { text: string; skills: string[] }

/** Splits text so the exact words that prove a skill can be highlighted. */
export function markSkills(text: string, wanted: string[]): Segment[] {
  const want = new Set(wanted);
  const hits: { start: number; end: number; skill: string }[] = [];
  for (const { name, patterns } of PATTERNS) {
    const proves = [name, ...(IMPLIES[name] ?? [])].filter((s) => want.has(s));
    if (!proves.length) continue;
    for (const p of patterns) {
      for (const m of text.matchAll(new RegExp(p.source, p.flags.includes("g") ? p.flags : `${p.flags}g`)))
        for (const skill of proves) hits.push({ start: m.index, end: m.index + m[0].length, skill });
    }
  }
  for (const skill of want) {
    if (skill in LEXICON) continue;
    for (const m of text.matchAll(literal(skill))) hits.push({ start: m.index, end: m.index + m[0].length, skill });
  }
  const cuts = [...new Set([0, text.length, ...hits.flatMap((h) => [h.start, h.end])])].sort((a, b) => a - b);
  return cuts.slice(0, -1).map((start, i) => {
    const end = cuts[i + 1]!;
    return { text: text.slice(start, end), skills: [...new Set(hits.filter((h) => h.start <= start && h.end >= end).map((h) => h.skill))] };
  });
}
