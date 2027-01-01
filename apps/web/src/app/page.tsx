import Link from "next/link";
import { redirect } from "next/navigation";
import { SearchButton } from "@/components/frame";
import { plural, when } from "@/lib/format";
import { Landing } from "@/components/landing";
import { currentUser, isLocal } from "@/lib/auth";
import { approvedToday, getAccount, getApplications, getFilteredOut, getQueue, recentEvents } from "@/lib/store";

const HIDDEN = new Set(["ai"]);
const SAID: Record<string, string> = {
  approved: "You approved", skipped: "You skipped", applied: "Applied for", interview: "Interview for", offer: "Offer for", rejected: "Not selected for",
};

function describe(kind: string, detail: string): string {
  if (kind !== "search") return `${SAID[kind] ?? kind} ${detail}`;
  try {
    const r = JSON.parse(detail) as { checked: number; problems: string[] };
    return `Checked ${plural(r.checked, "job")}.${r.problems.length ? ` ${r.problems.join(". ")}.` : ""}`;
  } catch {
    return "Searched for jobs";
  }
}

/** A search visits job sites one at a time, which takes a while. */
export const maxDuration = 120;

export default async function Today() {
  const account = await getAccount();
  if (!account) return (await currentUser()) && !isLocal() ? redirect("/welcome") : <Landing start={isLocal() ? "/welcome" : "/signup"} signIn={!isLocal()} />;
  const [queue, out, sent, today, events] = await Promise.all([
    getQueue(account), getFilteredOut(account), getApplications(account.userId), approvedToday(account), recentEvents(account.userId),
  ]);
  const toSend = sent.filter((r) => r.match.status === "approved").length;
  const closed = out.filter((r) => r.match.verdict === "no").length;
  const started = events.length > 0;

  return (
    <div className="wrap today">
      <section>
        <h1>{!started ? "Let’s find your first job." : queue.length ? `${plural(queue.length, "application")} ready for you.` : "Nothing waiting. Go look again."}</h1>
        <p className="sub">
          {!started ? `We’ll search for your ${plural(account.tracks.length, "job track")} and keep only the ones that accept people in ${account.profile.country.name}.`
            : `${closed ? `We left out ${plural(closed, "job")} that won’t take someone in ${account.profile.country.name}. ` : ""}You’ve approved ${today} of ${account.dailyLimit} today.`}
        </p>
        <div className="row">
          {queue.length > 0 && <Link className="button primary big" href="/review">Review {queue.length === 1 ? "it" : "them"}</Link>}
          <SearchButton quiet={queue.length > 0} />
        </div>
        {toSend > 0 && <p style={{ marginTop: 22 }}><Link href="/applications">{plural(toSend, "approved application")} still to send</Link></p>}
      </section>
      {started && (
        <section aria-labelledby="lately">
          <h2 id="lately">Lately</h2>
          <ul className="log">
            {events.filter((e) => !HIDDEN.has(e.kind)).map((e) => <li key={e.id}><time dateTime={e.at.toISOString()}>{when(e.at, account.profile.timeZone)}</time><span>{describe(e.kind, e.detail)}</span></li>)}
          </ul>
        </section>
      )}
    </div>
  );
}
