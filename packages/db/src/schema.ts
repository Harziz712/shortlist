import { boolean, index, integer, jsonb, pgTable, primaryKey, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import type { BoardProvider, Draft, Eligibility, Job, Profile, SourceId } from "@landoro/core";

/**
 * Every personal table carries userId. Row level security is on with no
 * policies, so Supabase's public API can't read any of these tables; only our
 * server, which connects as the owner, can.
 */
const when = (name: string) => timestamp(name, { withTimezone: true });

export const profiles = pgTable("profiles", {
  userId: text("user_id").primaryKey(),
  data: jsonb("data").$type<Profile>().notNull(),
  dailyLimit: integer("daily_limit").notNull().default(20),
  /** Hour of the person's day to search for them, or null for only when they ask. */
  searchHour: integer("search_hour"),
  /** Their calendar day of the last automatic search, so it runs once a day. */
  lastAutoSearch: text("last_auto_search"),
  updatedAt: when("updated_at").notNull().defaultNow(),
}).enableRLS();

export const tracks = pgTable("tracks", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  name: text("name").notNull(),
  titles: jsonb("titles").$type<string[]>().notNull(),
  summary: text("summary").notNull().default(""),
  minScore: integer("min_score").notNull().default(50),
  enabled: boolean("enabled").notNull().default(true),
}, (t) => [index("tracks_user").on(t.userId)]).enableRLS();

export const boards = pgTable("boards", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  provider: text("provider").$type<BoardProvider>().notNull(),
  token: text("token").notNull(),
  company: text("company").notNull(),
}, (t) => [uniqueIndex("boards_unique").on(t.userId, t.provider, t.token)]).enableRLS();

/** Jobs are shared: fetched once, matched against many people. */
export const jobs = pgTable("jobs", {
  id: serial("id").primaryKey(),
  source: text("source").$type<SourceId>().notNull(),
  externalId: text("external_id").notNull(),
  dedupeKey: text("dedupe_key").notNull(),
  title: text("title").notNull(),
  company: text("company").notNull(),
  url: text("url").notNull(),
  applyUrl: text("apply_url").notNull(),
  description: text("description").notNull(),
  locationText: text("location_text").notNull(),
  allowedLocations: jsonb("allowed_locations").$type<string[] | null>(),
  allowedUtcOffsets: jsonb("allowed_utc_offsets").$type<number[]>().notNull(),
  workplace: text("workplace").$type<Job["workplace"]>().notNull(),
  employmentType: text("employment_type"),
  salary: text("salary"),
  postedAt: when("posted_at"),
  expiresAt: when("expires_at"),
  firstSeenAt: when("first_seen_at").notNull().defaultNow(),
}, (t) => [uniqueIndex("jobs_source_external").on(t.source, t.externalId), index("jobs_dedupe").on(t.dedupeKey)]).enableRLS();

export const STATUSES = ["new", "skipped", "approved", "applied", "interview", "offer", "rejected"] as const;
export type Status = (typeof STATUSES)[number];

export const matches = pgTable("matches", {
  userId: text("user_id").notNull(),
  jobId: integer("job_id").notNull().references(() => jobs.id, { onDelete: "cascade" }),
  trackId: text("track_id").notNull(),
  score: integer("score").notNull(),
  verdict: text("verdict").$type<Eligibility["verdict"]>().notNull(),
  verdictReason: text("verdict_reason").notNull(),
  matchedSkills: jsonb("matched_skills").$type<string[]>().notNull(),
  missingSkills: jsonb("missing_skills").$type<string[]>().notNull(),
  reasons: jsonb("reasons").$type<string[]>().notNull(),
  status: text("status").$type<Status>().notNull().default("new"),
  /** Set once edited or approved. After approval it is the record of what was sent. */
  draft: jsonb("draft").$type<Draft>(),
  approvedAt: when("approved_at"),
  appliedAt: when("applied_at"),
}, (t) => [primaryKey({ columns: [t.userId, t.jobId] }), index("matches_queue").on(t.userId, t.status, t.score)]).enableRLS();

export const events = pgTable("events", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  jobId: integer("job_id"),
  kind: text("kind").notNull(),
  detail: text("detail").notNull(),
  at: when("at").notNull().defaultNow(),
}, (t) => [index("events_user").on(t.userId, t.at)]).enableRLS();
