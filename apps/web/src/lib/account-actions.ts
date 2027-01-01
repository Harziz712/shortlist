"use server";
import { redirect } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { boards, events, matches, profiles, tracks } from "@landoro/db";
import { currentUser, isLocal, requireUser, safePath, siteUrl, supabase } from "./auth";
import { db } from "./env";
import { supabaseConfig } from "./supabase";
import type { Result } from "./actions";

const credentials = z.object({ email: z.string().trim().email(), password: z.string().min(8).max(72) });
const notReady: Result = { ok: false, message: "Accounts aren’t open yet. Check back soon." };

export async function signUp(_: Result | null, form: FormData): Promise<Result> {
  if (!supabaseConfig()) return notReady;
  const parsed = credentials.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, message: "Enter your email and a password of at least 8 characters." };
  const { data, error } = await (await supabase()).auth.signUp({ ...parsed.data, options: { emailRedirectTo: `${siteUrl()}/auth/callback?next=/welcome` } });
  if (error) {
    if (error.code === "weak_password") return { ok: false, message: "That password is too easy to guess. Try a longer one." };
    if (error.status === 429) return { ok: false, message: "Too many sign-ups right now. Try again in an hour." };
    if (error.code === "email_address_not_authorized") return { ok: false, message: "We can’t email that address yet. Landoro is still in testing." };
    return { ok: false, message: "That didn’t work. Check your email address and try again." };
  }
  if (data.session) redirect("/welcome");
  return { ok: true, message: "Check your email. Open the link in this browser to finish." };
}

export async function signIn(_: Result | null, form: FormData): Promise<Result> {
  if (!supabaseConfig()) return notReady;
  const parsed = credentials.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, message: "Enter your email and password." };
  const { error } = await (await supabase()).auth.signInWithPassword(parsed.data);
  if (error) {
    if (error.code === "email_not_confirmed") return { ok: false, message: "Open the link we emailed you first." };
    if (error.status === 429) return { ok: false, message: "Too many tries. Wait a few minutes." };
    return { ok: false, message: "That email and password don’t match." };
  }
  redirect(safePath(form.get("next")));
}

export async function forgotPassword(_: Result | null, form: FormData): Promise<Result> {
  if (!supabaseConfig()) return notReady;
  const email = z.string().trim().email().safeParse(form.get("email"));
  if (!email.success) return { ok: false, message: "Enter your email." };
  await (await supabase()).auth.resetPasswordForEmail(email.data, { redirectTo: `${siteUrl()}/auth/callback?next=/new-password` });
  // Same answer either way, so nobody can find out who has an account.
  return { ok: true, message: "If that email has an account, a reset link is on its way. Open it in this browser." };
}

export async function newPassword(_: Result | null, form: FormData): Promise<Result> {
  if (!supabaseConfig()) return notReady;
  await requireUser();
  const password = z.string().min(8).max(72).safeParse(form.get("password"));
  if (!password.success) return { ok: false, message: "Use at least 8 characters." };
  const { error } = await (await supabase()).auth.updateUser({ password: password.data });
  if (error) return { ok: false, message: error.code === "same_password" ? "That’s your current password." : "That didn’t work. Ask for a new link." };
  redirect("/");
}

export async function signOut(): Promise<void> {
  if (!isLocal()) await (await supabase()).auth.signOut();
  redirect("/");
}

/** Erases everything we hold about the person, including the account itself. */
export async function deleteAccount(_: Result | null, form: FormData): Promise<Result> {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (form.get("confirm") !== "delete") return { ok: false, message: "Type the word delete to confirm." };
  try {
    await (await db()).transaction(async (tx) => {
      for (const table of [matches, events, boards, tracks, profiles]) await tx.delete(table).where(eq(table.userId, user.id));
      if (!isLocal()) await tx.execute(sql`delete from auth.users where id = ${user.id}::uuid`);
    });
  } catch (error) {
    console.error("delete account failed", error);
    return { ok: false, message: "We couldn’t delete your account. Nothing was removed. Try again." };
  }
  if (!isLocal()) await (await supabase()).auth.signOut({ scope: "local" });
  redirect("/");
}
