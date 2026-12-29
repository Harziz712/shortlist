import type { Job } from "@shortlist/core";

/** Made-up jobs at made-up companies, used only by `npm run demo`. */
const make = (n: number, days: number, job: Partial<Job> & Pick<Job, "title" | "company" | "description">): Job => ({
  source: "sample", externalId: `sample-${n}`, url: "https://example.com/job", applyUrl: "https://example.com/apply",
  locationText: "Worldwide", allowedLocations: [], allowedUtcOffsets: [], workplace: "remote", employmentType: "Full Time",
  salary: null, postedAt: new Date(Date.now() - days * 86_400_000), expiresAt: null, ...job,
});

export const sampleJobs = (): Job[] => [
  make(1, 1, { title: "Full Stack Engineer", company: "Harborlight", salary: "USD 48,000–66,000 annual",
    description: "We make scheduling software for small clinics. You’ll own features end to end in our TypeScript monorepo.\n\nWhat you’ll use\n• React and Next.js on the front end\n• Node.js, Prisma and PostgreSQL behind it\n• AWS for hosting, Playwright for tests\n\nWhat we look for\n• 2+ years of professional experience\n• Clear written English, since we work async\n• Docker is a plus" }),
  make(2, 2, { title: "Automation Specialist", company: "Pebble Ops", employmentType: "Contractor", salary: "USD 22–35 hourly",
    description: "We build internal tools for service businesses.\n\nYou’ll build and maintain workflows in Zapier, Make and Airtable, connect tools through webhooks and REST APIs, and keep client CRMs tidy.\n\nGoHighLevel experience helps. We hire from anywhere." }),
  make(3, 5, { title: "Frontend Engineer", company: "Tallyroom", locationText: "Africa, Europe", allowedLocations: ["Nigeria", "Kenya", "Germany", "Poland"], salary: "EUR 40,000–55,000 annual",
    description: "Tallyroom is stock-keeping for independent shops. You’ll rebuild our dashboard in React, TypeScript and Tailwind, with React Query for data.\n\n3+ years of experience preferred. Figma handoffs, GraphQL API." }),
  make(4, 4, { title: "GoHighLevel CRM Specialist", company: "Northbeam Dental Marketing", employmentType: "Part Time", locationText: "Remote", allowedLocations: null,
    description: "We run marketing for dental practices. You’ll set up GoHighLevel sub-accounts, build workflows and pipelines, manage A2P registration and Twilio numbers, and fix CRM sync issues." }),
  make(5, 1, { title: "React Developer", company: "Civicgrid", locationText: "United States", allowedLocations: ["United States"],
    description: "Build public-sector dashboards with React, TypeScript, Node.js and PostgreSQL." }),
  make(6, 6, { title: "Senior Software Engineer", company: "Quarrystone",
    description: "Go and Kubernetes services at scale, with Terraform and AWS. 7+ years of experience in backend engineering." }),
  make(7, 3, { title: "Software Engineer", company: "Lanternfish", locationText: "Remote", allowedLocations: null,
    description: "TypeScript, React and Node.js on a small product team. You must be located in the United States or Canada." }),
];
