import "server-only";
import path from "node:path";
import { getDb } from "@landoro/db";
import type { AiConfig } from "@landoro/core";

export const ROOT = path.resolve(/* turbopackIgnore: true */ process.cwd(), "../..");
export const db = () => getDb(ROOT);

export function aiConfig(): AiConfig | null {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  return apiKey ? { apiKey, model: process.env.AI_MODEL || "claude-sonnet-5-6" } : null;
}

/** Automatic searches need something to call /api/cron/search every hour. */
export const autoSearchReady = () => Boolean(process.env.CRON_SECRET);
