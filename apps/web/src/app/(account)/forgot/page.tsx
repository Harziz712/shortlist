import type { Metadata } from "next";
import { AccountForm } from "@/components/account-form";
import { forgotPassword } from "@/lib/account-actions";

export const metadata: Metadata = { title: "Reset your password" };

export default function Forgot() {
  return <AccountForm title="Reset your password." button="Email me a link" busy="Sending…" action={forgotPassword} links={[{ href: "/login", text: "Back to sign in" }]} />;
}
