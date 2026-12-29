import Link from "next/link";
import { redirect } from "next/navigation";
import { unsupportedClaims } from "@shortlist/core";
import { Decide } from "@/components/decide";
import { aiConfig } from "@/lib/env";
import { ago, SOURCE_LINKS, VERDICTS } from "@/lib/format";
import { draftFor, getAccount, getFilteredOut, getQueue, lastSearch } from "@/lib/store";

export default async function Review({ searchParams }: { searchParams: Promise<{ job?: string; view?: string }> }) {
  const params = await searchParams;
  const account = await getAccount();
  if (!account) redirect("/setup");

  const filtered = params.view === "filtered";
  const [queue, out] = await Promise.all([getQueue(account), getFilteredOut(account)]);
  const rows = filtered ? out : queue;

  if (!rows.length) {
    const searched = await lastSearch(account.userId);
    return (
      <div className="empty">
        <h1>{filtered ? "Nothing was filtered out" : searched ? "You’re up to date" : "Ready for your first search"}</h1>
        <p>{filtered ? "Every job we found is in your review list."
          : searched ? "There are no jobs waiting for a decision. Search again later, or widen your job titles in Setup."
          : `We’ll look for jobs that match your ${account.tracks.length} job tracks and accept people in ${account.profile.country.name}. Press “Find new jobs” to start.`}</p>
        {filtered ? <Link href="/">Back to review</Link> : out.length > 0 && <Link href="/?view=filtered">See {out.length} jobs we filtered out</Link>}
      </div>
    );
  }

  const chosen = rows.find((r) => String(r.job.id) === params.job);
  const row = chosen ?? rows[0]!;
  const { job, match } = row;
  const draft = draftFor(account, row);
  const track = account.tracks.find((t) => t.id === match.trackId);
  const href = (id: number) => `/?${filtered ? "view=filtered&" : ""}job=${id}`;

  return (
    <div className={`review ${chosen ? "open" : ""}`}>
      <aside className="rail" aria-label="Jobs">
        <header>
          <h2>{rows.length} {filtered ? "filtered out" : "to review"}</h2>
          {filtered ? <Link className="small" href="/">Back to review</Link> : out.length > 0 && <Link className="small" href="/?view=filtered">{out.length} filtered out</Link>}
        </header>
        <ul>
          {rows.map((r) => (
            <li key={r.job.id}>
              <Link href={href(r.job.id)} aria-current={r.job.id === job.id ? "true" : undefined}>
                <span className="score" aria-label={`Match ${r.match.score} out of 100`}>{r.match.score}</span>
                <span className="title">{r.job.title}</span>
                <span className="meta">{r.job.company}<br /><span className={`verdict ${r.match.verdict}`}>{VERDICTS[r.match.verdict]}</span></span>
              </Link>
            </li>
          ))}
        </ul>
      </aside>

      <article className="detail" key={job.id}>
        <Link className="back" href={filtered ? "/?view=filtered" : "/"}>Back to list</Link>
        <h1>{job.title}</h1>
        <p className="facts"><strong>{job.company}</strong>{job.salary && <span>{job.salary}</span>}{job.employmentType && <span>{job.employmentType}</span>}<span>{ago(job.postedAt)}</span></p>
        <p className="facts small"><a href={job.url} target="_blank" rel="noreferrer">{SOURCE_LINKS[job.source]}</a></p>

        <section className="why">
          <div>
            <h2 className={`verdict ${match.verdict}`}>{VERDICTS[match.verdict]}</h2>
            <p>{match.verdictReason}</p>
          </div>
          <div>
            <h2>{match.score} out of 100 for {track?.name ?? "your tracks"}</h2>
            <ul>{match.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
          </div>
        </section>

        {(match.matchedSkills.length > 0 || match.missingSkills.length > 0) && (
          <section className="why">
            {match.matchedSkills.length > 0 && <div><h2>On your CV</h2><ul className="skills" style={{ paddingLeft: 0 }}>{match.matchedSkills.map((s) => <li key={s}>{s}</li>)}</ul></div>}
            {match.missingSkills.length > 0 && <div><h2>Not on your CV</h2><ul className="skills missing" style={{ paddingLeft: 0 }}>{match.missingSkills.map((s) => <li key={s}>{s}</li>)}</ul></div>}
          </section>
        )}

        <Decide key={draft.coverLetter} jobId={job.id} letter={draft.coverLetter} aiReady={aiConfig() !== null}
          warnings={unsupportedClaims(draft.coverLetter, account.profile, job)} />

        <section>
          <h2>Job description</h2>
          <div className="description">{job.description}</div>
        </section>
      </article>
    </div>
  );
}
