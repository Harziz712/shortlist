CREATE TABLE "boards" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"provider" text NOT NULL,
	"token" text NOT NULL,
	"company" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "events" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"job_id" integer,
	"kind" text NOT NULL,
	"detail" text NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "jobs" (
	"id" serial PRIMARY KEY NOT NULL,
	"source" text NOT NULL,
	"external_id" text NOT NULL,
	"dedupe_key" text NOT NULL,
	"title" text NOT NULL,
	"company" text NOT NULL,
	"url" text NOT NULL,
	"apply_url" text NOT NULL,
	"description" text NOT NULL,
	"location_text" text NOT NULL,
	"allowed_locations" jsonb,
	"allowed_utc_offsets" jsonb NOT NULL,
	"workplace" text NOT NULL,
	"employment_type" text,
	"salary" text,
	"posted_at" timestamp with time zone,
	"expires_at" timestamp with time zone,
	"first_seen_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "matches" (
	"user_id" text NOT NULL,
	"job_id" integer NOT NULL,
	"track_id" text NOT NULL,
	"score" integer NOT NULL,
	"verdict" text NOT NULL,
	"verdict_reason" text NOT NULL,
	"matched_skills" jsonb NOT NULL,
	"missing_skills" jsonb NOT NULL,
	"reasons" jsonb NOT NULL,
	"status" text DEFAULT 'new' NOT NULL,
	"draft" jsonb,
	"approved_at" timestamp with time zone,
	"applied_at" timestamp with time zone,
	CONSTRAINT "matches_user_id_job_id_pk" PRIMARY KEY("user_id","job_id")
);
--> statement-breakpoint
CREATE TABLE "profiles" (
	"user_id" text PRIMARY KEY NOT NULL,
	"data" jsonb NOT NULL,
	"daily_limit" integer DEFAULT 20 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tracks" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"titles" jsonb NOT NULL,
	"summary" text DEFAULT '' NOT NULL,
	"min_score" integer DEFAULT 50 NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_job_id_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."jobs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "boards_unique" ON "boards" USING btree ("user_id","provider","token");--> statement-breakpoint
CREATE INDEX "events_user" ON "events" USING btree ("user_id","at");--> statement-breakpoint
CREATE UNIQUE INDEX "jobs_source_external" ON "jobs" USING btree ("source","external_id");--> statement-breakpoint
CREATE INDEX "jobs_dedupe" ON "jobs" USING btree ("dedupe_key");--> statement-breakpoint
CREATE INDEX "matches_queue" ON "matches" USING btree ("user_id","status","score");--> statement-breakpoint
CREATE INDEX "tracks_user" ON "tracks" USING btree ("user_id");