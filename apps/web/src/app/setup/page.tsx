import type { Metadata } from "next";
import { Boards } from "@/components/boards";
import { Leave } from "@/components/leave";
import { SetupForm } from "@/components/setup-form";
import { isLocal, requireUser } from "@/lib/auth";
import { autoSearchReady } from "@/lib/env";
import { listBoards, requireAccount } from "@/lib/store";

export const metadata: Metadata = { title: "Setup" };

export default async function Setup() {
  const [user, account] = [await requireUser(), await requireAccount()];
  return (
    <div className="wrap">
      <h1>What we know about you.</h1>
      <p className="soft" style={{ marginTop: 14, maxWidth: "56ch", fontSize: 18 }}>Every CV and letter is built from this page. Nothing gets added that you haven’t written here.</p>
      <div className="sheet form">
        <SetupForm profile={account.profile} tracks={account.tracks} dailyLimit={account.dailyLimit} searchHour={account.searchHour} autoSearch={autoSearchReady()} zones={[...new Set([account.profile.timeZone, "UTC", ...Intl.supportedValuesOf("timeZone")])]} />
        <Boards boards={await listBoards(user.id)} />
        <Leave email={user.email} local={isLocal()} />
      </div>
    </div>
  );
}
