"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useTransition } from "react";
import { searchNow, type Result } from "@/lib/actions";

const PAGES = [["/", "Today"], ["/review", "Review"], ["/applications", "Applications"], ["/setup", "Setup"]] as const;

export function Nav() {
  const path = usePathname();
  return (
    <nav aria-label="Main">
      {PAGES.map(([href, label]) => (
        <Link key={href} href={href} aria-current={(href === "/" ? path === "/" : path.startsWith(href)) ? "page" : undefined}>{label}</Link>
      ))}
    </nav>
  );
}

export function Message({ result }: { result: Result | null }) {
  return <span role="status" className={`message ${result ? (result.ok ? "good" : "bad") : ""}`}>{result?.message}</span>;
}

export function SearchButton({ quiet = false }: { quiet?: boolean }) {
  const [busy, start] = useTransition();
  const [result, setResult] = useState<Result | null>(null);
  return (
    <>
      <button className={`big ${quiet ? "" : "primary"}`} disabled={busy} onClick={() => start(async () => { setResult(null); setResult(await searchNow()); })}>
        {busy ? "Finding jobs…" : "Find new jobs"}
      </button>
      {busy ? <span role="status" className="soft">This can take a minute.</span> : result && <Message result={result} />}
    </>
  );
}
