import { Boards } from "@/components/boards";
import { SetupForm } from "@/components/setup-form";
import { blankProfile, blankTrack } from "@/lib/blank";
import { currentUserId } from "@/lib/env";
import { getAccount, listBoards } from "@/lib/store";

export default async function Setup() {
  const account = await getAccount();
  const boards = await listBoards(await currentUserId());
  return (
    <div className="page">
      <h1>{account ? "Setup" : "Set up your job search"}</h1>
      <p className="soft" style={{ marginTop: 8, maxWidth: "62ch" }}>Everything on your CVs and letters comes from this page. Nothing is added that you haven’t written here.</p>
      <SetupForm profile={account?.profile ?? blankProfile} tracks={account?.tracks.length ? account.tracks : [blankTrack()]} dailyLimit={account?.dailyLimit ?? 20} />
      <Boards boards={boards} />
    </div>
  );
}
