"use client";
import { useMemo, useState, useTransition } from "react";
import { approveJob, rewriteWithAi, saveLetter, skipJob, type Result } from "@/lib/actions";
import { Message } from "./frame";

export function Decide({ jobId, letter, warnings, aiReady }: { jobId: number; letter: string; warnings: string[]; aiReady: boolean }) {
  const [text, setText] = useState(letter);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, start] = useTransition();
  const changed = useMemo(() => text !== letter, [text, letter]);
  const run = (work: () => Promise<Result>) => start(async () => { setResult(null); setResult(await work()); });

  return (
    <section aria-labelledby="letter">
      <div className="letter-tools">
        <h2 id="letter">Your letter</h2>
        <div>
          {changed && <button className="plain" disabled={busy} onClick={() => run(() => saveLetter(jobId, text))}>Save changes</button>}
          {aiReady && <button className="plain" disabled={busy || changed} onClick={() => run(() => rewriteWithAi(jobId))}>{busy ? "Working…" : "Rewrite with AI"}</button>}
        </div>
      </div>
      {warnings.length > 0 && <p className="warn">This letter mentions {warnings.join(", ")}, which isn’t on your CV. Remove it, or add it in Setup if it’s true.</p>}
      <div className="letter">
        <textarea aria-labelledby="letter" value={text} onChange={(e) => setText(e.target.value)} />
      </div>
      <div className="decide">
        <button className="primary" disabled={busy} onClick={() => run(() => approveJob(jobId, text))}>Approve</button>
        <button disabled={busy} onClick={() => run(() => skipJob(jobId))}>Skip</button>
        <a href={`/api/cv/${jobId}`} target="_blank" rel="noreferrer">See the CV for this job</a>
        <Message result={result} />
      </div>
    </section>
  );
}
