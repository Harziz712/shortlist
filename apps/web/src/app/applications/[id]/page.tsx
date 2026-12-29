import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyButton, MarkApplied, StatusSelect } from "@/components/status";
import { SOURCE_LINKS } from "@/lib/format";
import { getAccount, getMatch } from "@/lib/store";

export default async function Application({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const account = await getAccount();
  const row = account && Number.isInteger(id) ? await getMatch(account.userId, id) : null;
  if (!row?.match.draft || !row.match.approvedAt) notFound();
  const { job, match } = row;
  const letter = row.match.draft.coverLetter;
  return (
    <div className="wrap">
      <p className="soft"><Link href="/applications">All applications</Link></p>
      <div className="send">
        <div>
          <h1>{job.title}</h1>
          <p style={{ marginTop: 14, fontSize: 19 }}>{job.company}</p>
          <p className="soft"><a href={job.url} target="_blank" rel="noreferrer">{SOURCE_LINKS[job.source]}</a></p>
          {match.status === "approved" ? (
            <ol className="steps">
              <li><span>Get the CV made for this job</span><a className="button" href={`/api/cv/${job.id}?download`}>Download CV</a></li>
              <li><span>Copy your letter</span><CopyButton text={letter} /></li>
              <li><span>Fill in the employer’s form</span><a className="button" href={job.applyUrl} target="_blank" rel="noreferrer">Open application</a></li>
              <li><span>Tell us when it’s sent</span><MarkApplied jobId={job.id} /></li>
            </ol>
          ) : (
            <div style={{ marginTop: 30, maxWidth: 320, display: "grid", gap: 14 }}>
              <h2>Where it stands</h2>
              <StatusSelect jobId={job.id} status={match.status} label={job.title} />
              <a className="button" href={`/api/cv/${job.id}?download`}>Download the CV you sent</a>
            </div>
          )}
        </div>
        <section className="sheet letter" aria-label="Letter"><div className="text">{letter}</div></section>
      </div>
    </div>
  );
}
