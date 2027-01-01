import { z } from "zod";
import { isTimeZone } from "./time";

export const bulletSchema = z.object({
  id: z.string(),
  /** Optional lead-in shown in bold on the CV, e.g. "Voice agent". */
  label: z.string().optional(),
  text: z.string().min(1),
});

export const experienceSchema = z.object({
  id: z.string(),
  title: z.string(),
  company: z.string(),
  dates: z.string(),
  /** How to introduce this role mid-sentence, e.g. "At Example Shop". */
  intro: z.string().optional(),
  bullets: z.array(bulletSchema),
});

export const profileSchema = z.object({
  name: z.string(),
  email: z.string(),
  phone: z.string(),
  city: z.string(),
  /** Country the person works from. Drives the eligibility check. */
  country: z.object({ code: z.string().length(2), name: z.string() }),
  /** IANA name such as Africa/Lagos, so daylight saving is handled for us. */
  timeZone: z.string().refine(isTimeZone, "Unknown time zone"),
  links: z.array(z.object({ label: z.string(), url: z.string() })),
  yearsExperience: z.number().min(0),
  availability: z.string(),
  summary: z.string(),
  skills: z.array(z.object({ group: z.string(), items: z.array(z.string()) })),
  experience: z.array(experienceSchema),
  projects: z.array(experienceSchema),
  education: z.array(z.string()),
  certifications: z.array(z.string()),
});

export const trackSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  titles: z.array(z.string()).min(1),
  /** Replaces the profile summary on CVs written for this track. */
  summary: z.string(),
  minScore: z.number().min(0).max(100),
  enabled: z.boolean(),
});

export type Bullet = z.infer<typeof bulletSchema>;
export type Experience = z.infer<typeof experienceSchema>;
export type Profile = z.infer<typeof profileSchema>;
export type Track = z.infer<typeof trackSchema>;

export type SourceId = "himalayas" | "greenhouse" | "lever" | "ashby" | "sample";

export interface Job {
  source: SourceId;
  externalId: string;
  title: string;
  company: string;
  /** Page describing the job. Also the attribution link. */
  url: string;
  /** Where the application happens, exactly as the source supplied it. */
  applyUrl: string;
  description: string;
  locationText: string;
  /** Countries or regions the source lists. Null when it doesn't say; empty when it says "no restriction". */
  allowedLocations: string[] | null;
  allowedUtcOffsets: number[];
  workplace: "remote" | "hybrid" | "onsite" | "unknown";
  employmentType: string | null;
  salary: string | null;
  postedAt: Date | null;
  expiresAt: Date | null;
}

export interface Eligibility {
  verdict: "yes" | "unclear" | "no";
  reason: string;
}

export interface Score {
  total: number;
  trackId: string;
  matchedSkills: string[];
  missingSkills: string[];
  reasons: string[];
}

/** Everything that goes to an employer. Stored whole once approved, so the log shows what was really sent. */
export interface Draft {
  summary: string;
  skills: Profile["skills"];
  experience: Experience[];
  projects: Experience[];
  coverLetter: string;
  writtenBy: "template" | "ai" | "you";
}
