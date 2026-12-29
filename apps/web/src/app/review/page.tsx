import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { markSkills, unsupportedClaims } from "@landoro/core";
import { Desk, type Paper } from "@/components/desk";
import { SearchButton } from "@/components/frame";
import { aiConfig } from "@/lib/env";
import { ago, plural, SOURCE_LINKS, VERDICTS } from "@/lib/format";
import { draftFor, getAccount, getFilteredOut, getMatch, getQueue } from "@/lib/store";

export const metadata: Metadata = { title: "Review" };

export default async function Review({ searchParams }: { searchParams: Promise<{ job?: string; view?: string }> }) {
  const params = await searchParams;
  const account = await getAccount();
  if (!account) redirect("/setup");
  const [queue, out] = await Promise.all([getQueue(account), getFilteredOut(account)]);

  if (params.view === "all" || params.view === "filtered") {
    const filtered = params.view === "filtered";
    const rows = filtered ? out : queue;
    return (
      <div className="wrap">
        <h1>{filtered ? `${plural(rows.length, "job")} left out` : `${plural(rows.length, "job")} to review`}</h1>
        <p className="soft" style={{ marginTop: 14 }}>{filtered ? "Open one if you think we got it wrong. " : ""}<Link href="/review">Back to review</Link></p>
        <ul className="jobs">
          {rows.map(({ job, match }) => (
            <li key={job.id}>
              <span className="score" aria-label={`Match ${match.score} out of 100`}>{match.score}</span>
              <div><Link href={`/review?job=${job.id}`}>{job.title}</Link><p>{job.company}</p><p className="soft">{match.verdict === "no" ? match.verdictReason : VERDICTS[match.verdict]}</p></div>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  const asked = Number(params.job);
  const picked = Number.isInteger(asked) && asked > 0 ? await getMatch(account.userId, asked) : null;
  const row = picked?.match.status === "new" ? picked : queue[0];

  if (!row) return (
    <div className="wrap today">
      <section>
        <h1>That’s everyone for now.</h1>
        <p className="sub">Search again later, or add more job titles in Setup.</p>
        <SearchButton />
        {out.length > 0 && <p style={{ marginTop: 22 }}><Link href="/review?view=filtered">See the {plural(out.length, "job")} we left out</Link></p>}
      </section>
    </div>
  );

  const { job, match } = row;
  const draft = draftFor(account, row);
  const mark = (text: string) => markSkills(text, match.matchedSkills);
  const role = (e: (typeof draft.experience)[number]) => ({
    id: e.id, heading: [e.title, e.company].filter(Boolean).join(", "),
    points: e.bullets.map((b) => ({ id: b.id, parts: mark(b.label ? `${b.label}: ${b.text}` : b.text) })),
  });
  const paper: Paper = {
    name: account.profile.name,
    contact: `${account.profile.city}, ${account.profile.country.name}. ${account.profile.email}`,
    summary: mark(draft.summary),
    skills: draft.skills.filter((g) => g.items.length).map((g) => ({ group: g.group, parts: mark(g.items.join(", ")) })),
    roles: [...draft.experience, ...draft.projects].map(role),
  };
  const rest = queue.filter((r) => r.job.id !== job.id);

  return (
    <div className="wrap reviewing">
      <Desk
        key={`${job.id}-${draft.writtenBy}-${draft.coverLetter.length}`}
        jobId={job.id} paper={paper} letter={draft.coverLetter} aiReady={aiConfig() !== null}
        warnings={unsupportedClaims(draft.coverLetter, account.profile, job)}
        matched={match.matchedSkills} missing={match.missingSkills}
        head={
          <div>
            <h1>{job.title}</h1>
            <p className="company">{job.company}</p>
            <p className="soft">{[job.salary, job.employmentType, ago(job.postedAt)].filter(Boolean).map((t) => <span key={t} style={{ display: "block" }}>{t}</span>)}</p>
            <p style={{ marginTop: 10 }}><b>{VERDICTS[match.verdict]}.</b> <span className="soft">{match.verdictReason}</span></p>
            <p className="soft" style={{ marginTop: 10 }}><a href={job.url} target="_blank" rel="noreferrer">{SOURCE_LINKS[job.source]}</a></p>
          </div>
        }
        reasons={match.reasons} score={match.score}
      />
      <nav className="next" aria-label="More jobs">
        {rest.length > 0 && <span className="soft">Next</span>}
        {rest.slice(0, 3).map((r) => <Link key={r.job.id} href={`/review?job=${r.job.id}`}><strong>{r.job.title}</strong><span className="soft">, {r.job.company}</span></Link>)}
        {rest.length > 3 && <Link href="/review?view=all" style={{ textDecoration: "underline" }}>See all {queue.length}</Link>}
        {out.length > 0 && <Link href="/review?view=filtered" className="soft" style={{ textDecoration: "underline" }}>{plural(out.length, "job")} left out</Link>}
      </nav>
      <details className="post"><summary>Read the full job post</summary><div>{job.description}</div></details>
    </div>
  );
}
