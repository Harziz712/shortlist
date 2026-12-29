"use client";
import { useState, useTransition, type ReactNode } from "react";
import type { Segment } from "@landoro/core";
import { approveJob, rewriteWithAi, saveLetter, skipJob, type Result } from "@/lib/actions";
import { Message } from "./frame";

export interface Paper {
  name: string; contact: string; summary: Segment[];
  skills: { group: string; parts: Segment[] }[];
  roles: { id: string; heading: string; points: { id: string; parts: Segment[] }[] }[];
}

interface Props {
  jobId: number; paper: Paper; letter: string; warnings: string[]; aiReady: boolean;
  matched: string[]; missing: string[]; reasons: string[]; score: number; head: ReactNode;
}

/** The job on the left, the CV and letter on the desk. Picking a skill lights up its proof on the CV. */
export function Desk({ jobId, paper, letter, warnings, aiReady, matched, missing, reasons, score, head }: Props) {
  const [picked, setPicked] = useState<string | null>(null);
  const [text, setText] = useState(letter);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, start] = useTransition();
  const changed = text !== letter;
  const run = (work: () => Promise<Result>) => start(async () => { setResult(null); setResult(await work()); });
  const lit = (skills: string[]) => (picked ? skills.includes(picked) : skills.length > 0);
  const Marked = ({ parts }: { parts: Segment[] }) => (
    <>{parts.map((p, i) => (p.skills.length ? <mark key={i} data-lit={lit(p.skills)}>{p.text}</mark> : p.text))}</>
  );

  return (
    <div className="desk">
      <div className="brief">
        {head}
        <div className="row decide">
          <button className="primary big" disabled={busy} onClick={() => run(() => approveJob(jobId, text))}>Approve</button>
          <button className="big" disabled={busy} onClick={() => run(() => skipJob(jobId))}>Skip</button>
          <Message result={result} />
        </div>
        {matched.length + missing.length > 0 && (
          <section aria-labelledby="asks">
            <h2 id="asks">They ask for</h2>
            <ul className="asks">
              {matched.map((s) => (
                <li key={s}><button aria-pressed={picked === s} data-lit={!picked || picked === s} onClick={() => setPicked(picked === s ? null : s)}><span className="have">{s}</span></button></li>
              ))}
              {missing.map((s) => <li key={s} className="miss"><span>{s}</span><span>Not on your CV</span></li>)}
            </ul>
          </section>
        )}
        <details><summary style={{ cursor: "pointer", minHeight: 32 }}>Match {score} out of 100</summary><ul className="soft" style={{ paddingLeft: 18, marginTop: 6 }}>{reasons.map((r) => <li key={r}>{r}</li>)}</ul></details>
      </div>

      <div className="papers">
        <section className="sheet cv" aria-label="Your CV for this job">
          <p className="name">{paper.name}</p>
          <p className="soft small" style={{ marginTop: 4 }}>{paper.contact}</p>
          <p style={{ marginTop: 16 }}><Marked parts={paper.summary} /></p>
          {paper.skills.map((g) => <p key={g.group}><b>{g.group}: </b><Marked parts={g.parts} /></p>)}
          {paper.roles.map((r) => (
            <div key={r.id}><h3>{r.heading}</h3><ul>{r.points.map((b) => <li key={b.id}><Marked parts={b.parts} /></li>)}</ul></div>
          ))}
          <p style={{ marginTop: 24 }}><a href={`/api/cv/${jobId}`} target="_blank" rel="noreferrer">Open as PDF</a></p>
        </section>

        <section className="sheet letter" aria-label="Your letter">
          {warnings.length > 0 && <p className="warn">This letter mentions {warnings.join(", ")}, which isn’t on your CV. Take it out, or add it in Setup if it’s true.</p>}
          <textarea aria-label="Letter" value={text} onChange={(e) => setText(e.target.value)} />
          <div className="row tools">
            {changed ? <button className="plain" disabled={busy} onClick={() => run(() => saveLetter(jobId, text))}>Save changes</button> : <span className="soft small">Click the letter to edit it</span>}
            {aiReady && <button className="plain" disabled={busy || changed} onClick={() => run(() => rewriteWithAi(jobId))}>{busy ? "Working…" : "Write it again with AI"}</button>}
          </div>
        </section>
      </div>
    </div>
  );
}
