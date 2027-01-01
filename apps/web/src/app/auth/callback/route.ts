import { NextResponse } from "next/server";
import { safePath, siteUrl, supabase } from "@/lib/auth";
import { supabaseConfig } from "@/lib/supabase";

/** Where links in our emails land. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const code = params.get("code");
  if (code && supabaseConfig()) {
    const { error } = await (await supabase()).auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${siteUrl()}${safePath(params.get("next"))}`);
  }
  return NextResponse.redirect(`${siteUrl()}/login?problem=link`);
}
