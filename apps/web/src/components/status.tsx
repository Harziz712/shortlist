"use client";
import { useState, useTransition } from "react";
import { setStatus, type Result } from "@/lib/actions";
import { Message } from "./frame";

const LABELS = { approved: "Ready to send", applied: "Applied", interview: "Interview", offer: "Offer", rejected: "Not selected" };

export function StatusSelect({ jobId, status, label }: { jobId: number; status: string; label: string }) {
  const [busy, start] = useTransition();
  const [result, setResult] = useState<Result | null>(null);
  return (
    <div>
      <select aria-label={`Status of ${label}`} value={status} disabled={busy}
        onChange={(e) => { const next = e.target.value; start(async () => { const r = await setStatus(jobId, next); setResult(r.ok ? null : r); }); }}>
        {Object.entries(LABELS).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
      {result && <Message result={result} />}
    </div>
  );
}

export function CopyButton({ text }: { text: string }) {
  const [state, setState] = useState("Copy letter");
  return <button onClick={async () => {
    try { await navigator.clipboard.writeText(text); setState("Copied"); } catch { setState("Select the text below to copy"); }
    setTimeout(() => setState("Copy letter"), 2500);
  }}>{state}</button>;
}

export function MarkApplied({ jobId }: { jobId: number }) {
  const [busy, start] = useTransition();
  const [result, setResult] = useState<Result | null>(null);
  return <><button className="primary" disabled={busy} onClick={() => start(async () => { setResult(await setStatus(jobId, "applied")); })}>Mark as applied</button>{result && !result.ok && <Message result={result} />}</>;
}
