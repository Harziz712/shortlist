"use client";
import { useState } from "react";
import type { Experience } from "@landoro/core";

export const id = () => crypto.randomUUID().slice(0, 8);
export const lines = (s: string) => s.split("\n").map((l) => l.trim()).filter(Boolean);
/** Commas inside brackets belong to one skill: "AWS (RDS, ElastiCache)". */
export const commas = (s: string) => s.split(/,(?![^(]*\))/).map((l) => l.trim()).filter(Boolean);
export const replace = <T,>(items: T[], i: number, next: T) => items.map((x, n) => (n === i ? next : x));
export const without = <T,>(items: T[], i: number) => items.filter((_, n) => n !== i);

/** Lets people type freely and turns the text into a list when they leave the field. */
export function ListField({ label, hint, value, onChange, mode }: { label: string; hint?: string; value: string[]; onChange: (v: string[]) => void; mode: "lines" | "commas" }) {
  const join = (v: string[]) => v.join(mode === "lines" ? "\n" : ", ");
  const [text, setText] = useState(join(value));
  return (
    <label>{label}{hint && <span className="hint"> {hint}</span>}
      <textarea value={text} onChange={(e) => { setText(e.target.value); onChange((mode === "lines" ? lines : commas)(e.target.value)); }} />
    </label>
  );
}

export function Roles({ title, addLabel, roles, onChange }: { title: string; addLabel: string; roles: Experience[]; onChange: (r: Experience[]) => void }) {
  return (
    <section className="block">
      <h2>{title}</h2>
      <div className="stack">
        {roles.map((role, i) => {
          const set = (patch: Partial<Experience>) => onChange(replace(roles, i, { ...role, ...patch }));
          return (
            <div className="item stack" key={role.id}>
              <div className="grid">
                <label>Title<input value={role.title} onChange={(e) => set({ title: e.target.value })} /></label>
                <label>Company or tools<input value={role.company} onChange={(e) => set({ company: e.target.value })} /></label>
                <label>Dates<input value={role.dates} onChange={(e) => set({ dates: e.target.value })} /></label>
                <label>In a letter <span className="hint">e.g. At Example Shop</span><input value={role.intro ?? ""} onChange={(e) => set({ intro: e.target.value || undefined })} /></label>
              </div>
              {role.bullets.map((b, n) => (
                <div className="point" key={b.id}>
                  <input aria-label="Heading (optional)" placeholder="Heading (optional)" value={b.label ?? ""} onChange={(e) => set({ bullets: replace(role.bullets, n, { ...b, label: e.target.value || undefined }) })} />
                  <textarea aria-label="What you did" value={b.text} onChange={(e) => set({ bullets: replace(role.bullets, n, { ...b, text: e.target.value }) })} />
                  <button type="button" className="plain" aria-label={`Remove point ${n + 1}`} onClick={() => set({ bullets: without(role.bullets, n) })}>Remove</button>
                </div>
              ))}
              <div>
                <button type="button" onClick={() => set({ bullets: [...role.bullets, { id: id(), text: "" }] })}>Add point</button>
                <button type="button" className="plain" onClick={() => onChange(without(roles, i))}>Remove {role.title || "this"}</button>
              </div>
            </div>
          );
        })}
        <div><button type="button" onClick={() => onChange([...roles, { id: id(), title: "", company: "", dates: "", bullets: [{ id: id(), text: "" }] }])}>{addLabel}</button></div>
      </div>
    </section>
  );
}

const HOURS = Array.from({ length: 24 }, (_, h) => h);
const clock = (h: number) => `${h % 12 || 12}${h < 12 ? "am" : "pm"}`;

/** When to search without being asked. */
export function SearchHour({ value, onChange }: { value: number | null; onChange: (hour: number | null) => void }) {
  return (
    <label>Search for me every day
      <select value={value ?? ""} onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}>
        <option value="">No, I’ll press the button</option>
        {HOURS.map((h) => <option key={h} value={h}>Around {clock(h)}</option>)}
      </select>
    </label>
  );
}
