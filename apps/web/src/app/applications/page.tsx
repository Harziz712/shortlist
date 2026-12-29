import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { StatusSelect } from "@/components/status";
import { plural } from "@/lib/format";
import { getAccount, getApplications } from "@/lib/store";

export const metadata: Metadata = { title: "Applications" };
const REPLIED = new Set(["interview", "offer", "rejected"]);

export default async function Applications() {
  const account = await getAccount();
  if (!account) redirect("/setup");
  const rows = await getApplications(account.userId);
  if (!rows.length) return (
    <div className="wrap today"><section><h1>No applications yet.</h1><p className="sub">Jobs you approve land here, with the CV and letter ready to send.</p><Link className="button primary big" href="/review">Review jobs</Link></section></div>
  );

  const sent = rows.filter((r) => r.match.appliedAt);
  const waiting = sent.filter((r) => r.match.status === "applied").length;
  const interviews = rows.filter((r) => r.match.status === "interview").length;
  const toSend = rows.length - sent.length;
  const byTrack = account.tracks
    .map((t) => { const mine = sent.filter((r) => r.match.trackId === t.id); return { name: t.name, sent: mine.length, replies: mine.filter((r) => REPLIED.has(r.match.status)).length }; })
    .filter((t) => t.sent > 0);
  const headline = interviews ? `${plural(interviews, "interview")} to get ready for.` : waiting ? `${waiting} out there, waiting to hear.` : toSend ? `${toSend} approved, not sent yet.` : "Every one has an answer.";
  const days = (d: Date) => Math.max(0, Math.floor((Date.now() - d.getTime()) / 86_400_000));

  return (
    <>
      <div className="wrap" style={{ paddingBottom: 0 }}>
        <h1 style={{ maxWidth: "15ch" }}>{headline}</h1>
        {sent.length >= 5 && byTrack.some((t) => t.replies > 0) && (
          <div className="tracks" role="group" aria-label="Replies by job track">
            {byTrack.map((t) => (
              <div key={t.name} style={{ display: "contents" }}>
                <span>{t.name}</span><span className="bar" aria-hidden="true"><i style={{ width: `${(t.replies / t.sent) * 100}%` }} /></span><span>{plural(t.replies, "reply", "replies")} from {t.sent}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="sheet floor">
        <ul className="waiting">
          {rows.map(({ job, match }) => {
            const n = match.appliedAt ? days(match.appliedAt) : null;
            return (
              <li key={job.id}>
                <div>
                  <Link href={`/applications/${job.id}`}>{job.title}</Link>
                  <p>{job.company}</p>
                  {n === null ? <p className="soft">Approved, not sent yet</p>
                    : match.status === "applied" && <div className="days" data-late={n >= 7}><i style={{ width: `${Math.min(60, 2 + n * 4)}%` }} />{n === 0 ? "Sent today" : `${plural(n, "day")}${n >= 7 ? ", time to follow up" : ""}`}</div>}
                </div>
                <StatusSelect jobId={job.id} status={match.status} label={`${job.title} at ${job.company}`} />
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}
