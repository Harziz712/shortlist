import type { Metadata } from "next";
import { AccountForm } from "@/components/account-form";
import { newPassword } from "@/lib/account-actions";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "New password" };

export default async function NewPassword() {
  await requireUser();
  return <AccountForm title="Choose a new password." button="Save password" busy="Saving…" email={false} password="new-password" action={newPassword} />;
}
