"use client";
import Link from "next/link";
import { useActionState } from "react";
import type { Result } from "@/lib/actions";
import { Message } from "./frame";

interface Props {
  title: string; button: string; busy: string; email?: boolean; password?: "current-password" | "new-password"; next?: string;
  action: (previous: Result | null, form: FormData) => Promise<Result>; start?: Result; links?: { href: string; text: string }[];
}

export function AccountForm({ title, button, busy: busyText, email = true, password, next, action, start = undefined, links = [] }: Props) {
  const [result, submit, busy] = useActionState(action, start ?? null);
  return (
    <div className="wrap account">
      <form action={submit} className="sheet slip stack">
        <h1>{title}</h1>
        {next && <input type="hidden" name="next" value={next} />}
        {email && <label>Email<input name="email" type="email" autoComplete="email" required /></label>}
        {password && <label>Password{password === "new-password" && <span className="hint"> at least 8 characters</span>}<input name="password" type="password" autoComplete={password} minLength={8} maxLength={72} required /></label>}
        <div><button className="primary big" disabled={busy}>{busy ? busyText : button}</button></div>
        <Message result={result} />
        {links.length > 0 && <p className="row small">{links.map((l) => <Link key={l.href} href={l.href}>{l.text}</Link>)}</p>}
      </form>
    </div>
  );
}
