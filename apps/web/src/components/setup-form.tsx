"use client";
import { useState, useTransition } from "react";
import type { Experience, Profile, Track } from "@shortlist/core";
import { readCv, saveSetup, type Result } from "@/lib/actions";
import { blankTrack } from "@/lib/blank";
import { Message } from "./frame";

const id = () => crypto.randomUUID().slice(0, 8);
const lines = (s: string) => s.split("\n").map((l) => l.trim()).filter(Boolean);
/** Commas inside brackets belong to one skill: "AWS (RDS, ElastiCache)". */
const commas = (s: string) => s.split(/,(?![^(]*\))/).map((l) => l.trim()).filter(Boolean);
const replace = <T,>(items: T[], i: number, next: T) => items.map((x, n) => (n === i ? next : x));
const without = <T,>(items: T[], i: number) => items.filter((_, n) => n !== i);

/** Lets people type freely and turns the text into a list when they leave the field. */
function ListField({ label, hint, value, onChange, mode }: { label: string; hint?: string; value: string[]; onChange: (v: string[]) => void; mode: "lines" | "commas" }) {
  const join = (v: string[]) => v.join(mode === "lines" ? "\n" : ", ");
  const [text, setText] = useState(join(value));
  return (
    <label>{label}{hint && <span className="hint"> {hint}</span>}
      <textarea value={text} onChange={(e) => { setText(e.target.value); onChange((mode === "lines" ? lines : commas)(e.target.value)); }} />
    </label>
  );
}

function Roles({ title, addLabel, roles, onChange }: { title: string; addLabel: string; roles: Experience[]; onChange: (r: Experience[]) => void }) {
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

export function SetupForm(initial: { profile: Profile; tracks: Track[]; dailyLimit: number }) {
  const [p, setP] = useState(initial.profile);
  const [tracks, setTracks] = useState(initial.tracks);
  const [limit, setLimit] = useState(initial.dailyLimit);
  const [version, setVersion] = useState(0);
  const [saved, setSaved] = useState<Result | null>(null);
  const [read, setRead] = useState<Result | null>(null);
  const [saving, startSave] = useTransition();
  const [reading, startRead] = useTransition();
  const set = (patch: Partial<Profile>) => { setSaved(null); setP((old) => ({ ...old, ...patch })); };
  const setTrack = (i: number, patch: Partial<Track>) => { setSaved(null); setTracks((old) => replace(old, i, { ...old[i]!, ...patch })); };

  function save() {
    const tidy = (roles: Experience[]) => roles.map((r) => ({ ...r, bullets: r.bullets.filter((b) => b.text.trim()) })).filter((r) => r.title.trim());
    startSave(async () => setSaved(await saveSetup({
      profile: { ...p, experience: tidy(p.experience), projects: tidy(p.projects), links: p.links.filter((l) => l.url.trim()) }, tracks, dailyLimit: limit,
    })));
  }

  return (
    <div key={version}>
      <section className="block">
        <h2>Your CV</h2>
        <form className="grid" style={{ alignItems: "end" }} action={(form) => startRead(async () => {
          const r = await readCv(form);
          setRead(r);
          if (r.profile) { setP(r.profile); setVersion((v) => v + 1); setSaved(null); }
        })}>
          <label>PDF file<input type="file" name="cv" accept="application/pdf" required /></label>
          <button disabled={reading}>{reading ? "Reading your CV…" : "Read my CV"}</button>
        </form>
        <p style={{ marginTop: 10 }}><Message result={read} /></p>
      </section>

      <section className="block">
        <h2>About you</h2>
        <div className="grid">
          <label>Full name<input autoComplete="name" value={p.name} onChange={(e) => set({ name: e.target.value })} /></label>
          <label>Email<input type="email" autoComplete="email" value={p.email} onChange={(e) => set({ email: e.target.value })} /></label>
          <label>Phone<input type="tel" autoComplete="tel" value={p.phone} onChange={(e) => set({ phone: e.target.value })} /></label>
          <label>City<input value={p.city} onChange={(e) => set({ city: e.target.value })} /></label>
          <label>Country<input value={p.country.name} onChange={(e) => set({ country: { ...p.country, name: e.target.value } })} /></label>
          <label>Country code <span className="hint">two letters</span><input maxLength={2} value={p.country.code} onChange={(e) => set({ country: { ...p.country, code: e.target.value.toUpperCase() } })} /></label>
          <label>Hours from UTC<input type="number" step="0.5" min={-12} max={14} value={p.utcOffset} onChange={(e) => set({ utcOffset: Number(e.target.value) })} /></label>
          <label>Years of experience<input type="number" min={0} step="0.5" value={p.yearsExperience} onChange={(e) => set({ yearsExperience: Number(e.target.value) })} /></label>
        </div>
        <div className="stack">
          <ListField label="Links" hint="one full address per line: LinkedIn, GitHub, portfolio" mode="lines" value={p.links.map((l) => l.url)} onChange={(urls) => set({ links: urls.map((url) => ({ label: url, url })) })} />
          <label>Availability <span className="hint">a sentence used in your letters</span><input value={p.availability} onChange={(e) => set({ availability: e.target.value })} /></label>
          <label>Summary<textarea value={p.summary} onChange={(e) => set({ summary: e.target.value })} /></label>
        </div>
      </section>

      <section className="block">
        <h2>Jobs you want</h2>
        <p className="soft">Each track searches its own titles and puts its own summary at the top of your CV.</p>
        <div className="stack">
          {tracks.map((t, i) => (
            <div className="item stack" key={t.id}>
              <div className="grid">
                <label>Track name<input value={t.name} onChange={(e) => setTrack(i, { name: e.target.value })} /></label>
                <label>Lowest score to show me<input type="number" min={0} max={100} value={t.minScore} onChange={(e) => setTrack(i, { minScore: Number(e.target.value) })} /></label>
              </div>
              <ListField label="Job titles" hint="separate with commas" mode="commas" value={t.titles} onChange={(titles) => setTrack(i, { titles })} />
              <label>CV summary for this track<textarea value={t.summary} onChange={(e) => setTrack(i, { summary: e.target.value })} /></label>
              <div>
                <label className="check"><input type="checkbox" checked={t.enabled} onChange={(e) => setTrack(i, { enabled: e.target.checked })} />Search for these jobs</label>
                {tracks.length > 1 && <button type="button" className="plain" onClick={() => setTracks(without(tracks, i))}>Remove {t.name || "this track"}</button>}
              </div>
            </div>
          ))}
          <div><button type="button" onClick={() => setTracks([...tracks, blankTrack()])}>Add job track</button></div>
          <label style={{ maxWidth: 260 }}>Most approvals in a day <span className="hint">up to 100</span><input type="number" min={1} max={100} value={limit} onChange={(e) => { setSaved(null); setLimit(Number(e.target.value)); }} /></label>
        </div>
      </section>

      <section className="block">
        <h2>Skills</h2>
        <div className="stack">
          {p.skills.map((g, i) => (
            <div className="item stack" key={i}>
              <label>Group<input value={g.group} onChange={(e) => set({ skills: replace(p.skills, i, { ...g, group: e.target.value }) })} /></label>
              <ListField label="Skills" hint="separate with commas" mode="commas" value={g.items} onChange={(items) => set({ skills: replace(p.skills, i, { ...g, items }) })} />
            </div>
          ))}
          <div><button type="button" onClick={() => set({ skills: [...p.skills, { group: "", items: [] }] })}>Add skill group</button></div>
        </div>
      </section>

      <Roles title="Experience" addLabel="Add job" roles={p.experience} onChange={(experience) => set({ experience })} />
      <Roles title="Projects" addLabel="Add project" roles={p.projects} onChange={(projects) => set({ projects })} />

      <section className="block">
        <h2>Education and certificates</h2>
        <div className="stack">
          <ListField label="Education" hint="one per line" mode="lines" value={p.education} onChange={(education) => set({ education })} />
          <ListField label="Certificates" hint="one per line" mode="lines" value={p.certifications} onChange={(certifications) => set({ certifications })} />
        </div>
      </section>

      <div className="savebar"><button className="primary" disabled={saving} onClick={save}>{saving ? "Saving…" : "Save setup"}</button><Message result={saved} /></div>
    </div>
  );
}
