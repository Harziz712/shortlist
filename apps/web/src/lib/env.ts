import "server-only";
import path from "node:path";
import { getDb } from "@shortlist/db";
import type { AiConfig } from "@shortlist/core";

export const ROOT = path.resolve(/* turbopackIgnore: true */ process.cwd(), "../..");
export const db = () => getDb(ROOT);

/** One person for now. When accounts arrive, return the signed-in user's id here and nothing else changes. */
export async function currentUserId(): Promise<string> {
  return "me";
}

export function aiConfig(): AiConfig | null {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  return apiKey ? { apiKey, model: process.env.AI_MODEL || "claude-sonnet-5-6" } : null;
}
