import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Welcome } from "@/components/welcome";
import { requireUser } from "@/lib/auth";
import { blankProfile } from "@/lib/blank";
import { autoSearchReady } from "@/lib/env";
import { getAccount } from "@/lib/store";

export const metadata: Metadata = { title: "Set up" };

export default async function WelcomePage() {
  const user = await requireUser();
  if (await getAccount()) redirect("/");
  return <div className="wrap"><Welcome start={{ ...blankProfile, email: user.email }} autoSearch={autoSearchReady()} /></div>;
}
