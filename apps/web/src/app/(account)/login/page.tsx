import type { Metadata } from "next";
import { AccountForm } from "@/components/account-form";
import { signIn } from "@/lib/account-actions";
import { safePath } from "@/lib/auth";

export const metadata: Metadata = { title: "Sign in" };

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; problem?: string }> }) {
  const { next, problem } = await searchParams;
  return <AccountForm title="Welcome back." button="Sign in" busy="Signing in…" password="current-password" next={safePath(next)} action={signIn}
    start={problem ? { ok: false, message: "That link has expired or was opened in another browser. Sign in, or ask for a new one." } : undefined}
    links={[{ href: "/signup", text: "Create an account" }, { href: "/forgot", text: "Forgot your password?" }]} />;
}
