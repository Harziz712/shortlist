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
  return (
    <div className="page">
      <p><Link href="/applications">All applications</Link></p>
      <h1 style={{ marginTop: 16 }}>{job.title}</h1>
      <p className="soft" style={{ marginTop: 6 }}>{job.company}. <a href={job.url} target="_blank" rel="noreferrer">{SOURCE_LINKS[job.source]}</a></p>
      {match.status === "approved" ? (
        <ol className="steps">
          <li><div className="do"><span>Download the CV made for this job</span><a className="button" href={`/api/cv/${job.id}?download`}>Download CV</a></div></li>
          <li><div className="do"><span>Copy the letter</span><CopyButton text={match.draft!.coverLetter} /></div></li>
          <li><div className="do"><span>Fill in the employer’s form</span><a className="button" href={job.applyUrl} target="_blank" rel="noreferrer">Open application</a></div></li>
          <li><div className="do"><span>Tell us once it’s sent</span><MarkApplied jobId={job.id} /></div></li>
        </ol>
      ) : (
        <div className="grid" style={{ alignItems: "end" }}>
          <div><h2>Status</h2><StatusSelect jobId={job.id} status={match.status} label={job.title} /></div>
          <a className="button" href={`/api/cv/${job.id}?download`}>Download the CV you sent</a>
        </div>
      )}
      <section style={{ marginTop: 36 }}>
        <h2>Letter</h2>
        <div className="letter"><div className="text">{match.draft!.coverLetter}</div></div>
      </section>
    </div>
  );
}
