import { createServerClient, type CookieMethodsServer } from "@supabase/ssr";

export function supabaseConfig(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && key ? { url, key } : null;
}

export function supabaseWith(cookies: CookieMethodsServer) {
  const config = supabaseConfig();
  if (!config) throw new Error("Accounts aren’t set up yet.");
  return createServerClient(config.url, config.key, { cookies });
}
