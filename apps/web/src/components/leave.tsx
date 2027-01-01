"use client";
import { useActionState } from "react";
import { deleteAccount, signOut } from "@/lib/account-actions";
import { Message } from "./frame";

export function Leave({ email, local }: { email: string; local: boolean }) {
  const [result, erase, busy] = useActionState(deleteAccount, null);
  return (
    <section className="block" style={{ borderBottom: 0 }} aria-labelledby="leave">
      <h2 id="leave">{local ? "Start again" : "Your account"}</h2>
      {!local && <form action={signOut} className="row" style={{ marginTop: 12 }}><span>Signed in as {email}</span><button>Sign out</button></form>}
      <details style={{ marginTop: 14 }}>
        <summary style={{ cursor: "pointer", minHeight: 44, paddingTop: 10 }}>{local ? "Erase everything" : "Delete my account"}</summary>
        <form action={erase} className="stack">
          <p>This erases your details, CVs, letters and applications. It can’t be undone.</p>
          <div className="row" style={{ alignItems: "end" }}>
            <label>Type “delete” to confirm<input name="confirm" autoComplete="off" required /></label>
            <button disabled={busy}>{busy ? "Erasing…" : local ? "Erase everything" : "Delete my account"}</button>
          </div>
          <Message result={result} />
        </form>
      </details>
    </section>
  );
}
