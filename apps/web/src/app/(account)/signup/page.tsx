import type { Metadata } from "next";
import { AccountForm } from "@/components/account-form";
import { signUp } from "@/lib/account-actions";

export const metadata: Metadata = { title: "Create an account" };

export default function SignUp() {
  return <AccountForm title="Let’s get you hired." button="Create account" busy="Creating…" password="new-password" action={signUp}
    links={[{ href: "/login", text: "I already have an account" }, { href: "/privacy", text: "What we do with your details" }]} />;
}
