"use client";
import { useActionState } from "react";
import { addBoard, removeBoard } from "@/lib/actions";
import { Message } from "./frame";

export function Boards({ boards }: { boards: { id: number; company: string; provider: string }[] }) {
  const [result, add, busy] = useActionState(addBoard, null);
  return (
    <section className="block" aria-labelledby="boards">
      <h2 id="boards">Companies to watch</h2>
      <p className="soft">We always search Himalayas. Add careers pages of companies you like and we’ll check those too. Works with Greenhouse, Lever and Ashby pages.</p>
      <ul className="boards">
        {boards.map((b) => <li key={b.id}><span>{b.company}</span><form action={removeBoard}><input type="hidden" name="id" value={b.id} /><button className="plain" aria-label={`Remove ${b.company}`}>Remove</button></form></li>)}
      </ul>
      <form action={add} className="grid" style={{ alignItems: "end" }}>
        <label>Careers page link<input name="url" required placeholder="https://jobs.lever.co/company" /></label>
        <label>Company name<input name="company" /></label>
        <button disabled={busy}>Add company</button>
      </form>
      <p style={{ marginTop: 10 }}><Message result={result} /></p>
    </section>
  );
}
