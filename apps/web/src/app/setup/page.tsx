import type { Metadata } from "next";
import { Boards } from "@/components/boards";
import { SetupForm } from "@/components/setup-form";
import { blankProfile, blankTrack } from "@/lib/blank";
import { currentUserId } from "@/lib/env";
import { getAccount, listBoards } from "@/lib/store";

export const metadata: Metadata = { title: "Setup" };

export default async function Setup() {
  const account = await getAccount();
  const boards = await listBoards(await currentUserId());
  return (
    <div className="wrap">
      <h1>{account ? "What we know about you." : "Start with your CV."}</h1>
      <p className="soft" style={{ marginTop: 14, maxWidth: "56ch", fontSize: 18 }}>Every CV and letter is built from this page. Nothing gets added that you haven’t written here.</p>
      <div className="sheet form">
        <SetupForm profile={account?.profile ?? blankProfile} tracks={account?.tracks.length ? account.tracks : [blankTrack()]} dailyLimit={account?.dailyLimit ?? 20} />
        <Boards boards={boards} />
      </div>
    </div>
  );
}
