import { NextResponse, type NextRequest } from "next/server";
import { supabaseConfig, supabaseWith } from "./lib/supabase";

const OPEN = /^\/(?:$|login$|signup$|forgot$|privacy$|auth\/|api\/cron\/)/;

/** Keeps people signed in, and sends visitors to sign in before any private page. Pages and actions check again themselves. */
export async function proxy(request: NextRequest) {
  if (!supabaseConfig()) return NextResponse.next();
  let response = NextResponse.next({ request });
  const client = supabaseWith({
    getAll: () => request.cookies.getAll(),
    setAll: (items, headers) => {
      for (const { name, value } of items) request.cookies.set(name, value);
      response = NextResponse.next({ request });
      for (const { name, value, options } of items) response.cookies.set(name, value, options);
      for (const [key, value] of Object.entries(headers ?? {})) response.headers.set(key, value);
    },
  });
  const { data } = await client.auth.getClaims();
  if (data?.claims || OPEN.test(request.nextUrl.pathname)) return response;
  const login = new URL("/login", request.url);
  login.searchParams.set("next", request.nextUrl.pathname);
  const away = NextResponse.redirect(login);
  for (const cookie of response.cookies.getAll()) away.cookies.set(cookie);
  return away;
}

export const config = { matcher: ["/((?!_next/|icon.svg|favicon.ico).*)"] };
