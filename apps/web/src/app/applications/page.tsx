import Link from "next/link";
import { redirect } from "next/navigation";
import { StatusSelect } from "@/components/status";
import { getAccount, getApplications } from "@/lib/store";

const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export default async function Applications() {
  const account = await getAccount();
  if (!account) redirect("/setup");
  const rows = await getApplications(account.userId);
  if (!rows.length) return (
    <div className="empty"><h1>No applications yet</h1><p>Jobs you approve appear here, with the CV and letter ready to send.</p><Link href="/">Review jobs</Link></div>
  );
  return (
    <div className="page">
      <h1>Applications</h1>
      <ul className="apps">
        {rows.map(({ job, match }) => (
          <li key={job.id}>
            <div>
              <Link href={`/applications/${job.id}`}>{job.title}</Link>
              <p className="soft">{job.company}. {match.appliedAt ? `Applied ${day(match.appliedAt)}` : `Approved ${match.approvedAt ? day(match.approvedAt) : ""}, not sent yet`}</p>
            </div>
            <StatusSelect jobId={job.id} status={match.status} label={`${job.title} at ${job.company}`} />
          </li>
        ))}
      </ul>
    </div>
  );
}
