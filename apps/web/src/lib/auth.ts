import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { supabaseConfig, supabaseWith } from "./supabase";

export interface User { id: string; email: string }

/** True when there are no accounts because this is someone's own computer. Never true on a hosted site. */
export const isLocal = () => !supabaseConfig() && (process.env.NODE_ENV !== "production" || Boolean(process.env.LANDORO_LOCAL));

export async function supabase() {
  const jar = await cookies();
  return supabaseWith({
    getAll: () => jar.getAll(),
    setAll: (items) => {
      try {
        for (const { name, value, options } of items) jar.set(name, value, options);
      } catch {
        // Pages can't set cookies; proxy.ts has already refreshed them.
      }
    },
  });
}

/** Who is signed in, checked against the token's signature. */
export const currentUser = cache(async (): Promise<User | null> => {
  if (isLocal()) return { id: "me", email: "" };
  if (!supabaseConfig()) return null;
  const { data } = await (await supabase()).auth.getClaims();
  const claims = data?.claims;
  return claims?.sub ? { id: claims.sub, email: typeof claims.email === "string" ? claims.email : "" } : null;
});

export async function requireUser(): Promise<User> {
  return (await currentUser()) ?? redirect("/login");
}

/** Only ever send people to a page on this site. */
export function safePath(path: unknown, fallback = "/"): string {
  return typeof path === "string" && /^\/(?![/\\])[\w\-/?=&.]*$/.test(path) ? path : fallback;
}

export function siteUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return host ? `https://${host}` : "http://localhost:3000";
}
