"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { COUNTRIES, JOB_TYPES, type Experience, type Profile, type Track } from "@landoro/core";
import { readCv, saveSetup, type Result } from "@/lib/actions";
import { ListField, Roles, SearchHour } from "./fields";
import { Message } from "./frame";

const STEPS = ["Your CV", "About you", "Jobs you want", "Your pace"];

/** First-time setup. Nothing is saved until the last step. */
export function Welcome({ start, autoSearch }: { start: Profile; autoSearch: boolean }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [p, setP] = useState(start);
  const [fromCv, setFromCv] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [own, setOwn] = useState<string[]>([]);
  const [typing, setTyping] = useState("");
  const [limit, setLimit] = useState(10);
  const [hour, setHour] = useState<number | null>(autoSearch ? 7 : null);
  const [problem, setProblem] = useState<Result | null>(null);
  const [busy, go] = useTransition();
  const title = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  const set = (patch: Partial<Profile>) => setP((old) => ({ ...old, ...patch }));

  useEffect(() => setP((old) => ({ ...old, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC" })), []);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    window.scrollTo(0, 0);
    title.current?.focus();
  }, [step]);

  const move = (to: number) => { setProblem(null); setStep(to); };
  const complain = (message: string) => setProblem({ ok: false, message });

  function upload(file: File | undefined) {
    if (!file) return;
    const form = new FormData();
    form.set("cv", file);
    go(async () => {
      setProblem(null);
      const r = await readCv(form);
      if (!r.profile) return setProblem(r);
      setP((old) => ({ ...r.profile!, timeZone: old.timeZone }));
      setFromCv(true);
      move(1);
    });
  }

  function addOwn() {
    const t = typing.trim();
    if (t && ![...own].some((o) => o.toLowerCase() === t.toLowerCase())) setOwn([...own, t]);
    setTyping("");
  }

  function finish() {
    const tracks: Track[] = [
      ...JOB_TYPES.filter((t) => picked.includes(t.name)).map((t) => ({ name: t.name, titles: t.titles })),
      ...own.map((t) => ({ name: t, titles: [t] })),
    ].map((t) => ({ ...t, id: crypto.randomUUID(), summary: "", minScore: 45, enabled: true }));
    const tidy = (roles: Experience[]) => roles.map((r) => ({ ...r, bullets: r.bullets.filter((b) => b.text.trim()) })).filter((r) => r.title.trim());
    go(async () => {
      const r = await saveSetup({ profile: { ...p, experience: tidy(p.experience), projects: tidy(p.projects) }, tracks, dailyLimit: limit, searchHour: hour });
      if (!r.ok) return setProblem(r);
      router.push("/");
      router.refresh();
    });
  }

  const chosen = picked.length + own.length;
  return (
    <div className="welcome">
      <p className="soft">Step {step + 1} of {STEPS.length}</p>
      <h1 ref={title} tabIndex={-1}>{["Start with your CV.", fromCv ? "Did we read it right?" : "Tell us about you.", "What are you looking for?", "How fast should we go?"][step]}</h1>

      {step === 0 && (
        <div className="sheet slip stack">
          <p style={{ fontSize: 18 }}>We’ll read it so you don’t have to type it all out. You check everything before it’s saved.</p>
          <label className="drop" data-busy={busy} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); upload(e.dataTransfer.files[0]); }}>
            <input type="file" accept="application/pdf" disabled={busy} onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
            <span className="button primary big">{busy ? "Reading your CV…" : "Choose a PDF"}</span>
            <span className="hint">or drop it here</span>
          </label>
          <Message result={problem} />
          <div><button className="plain" disabled={busy} onClick={() => move(1)}>I don’t have a PDF. I’ll type it in</button></div>
        </div>
      )}

      {step === 1 && (
        <form className="sheet form" onSubmit={(e) => {
          e.preventDefault();
          if (!p.country.code) return complain("Choose the country you work from.");
          move(2);
        }}>
          <section className="block">
            <div className="grid" style={{ marginTop: 0 }}>
              <label>Full name<input required autoComplete="name" value={p.name} onChange={(e) => set({ name: e.target.value })} /></label>
              <label>Email employers should use<input required type="email" autoComplete="email" value={p.email} onChange={(e) => set({ email: e.target.value })} /></label>
              <label>Phone<input type="tel" autoComplete="tel" value={p.phone} onChange={(e) => set({ phone: e.target.value })} /></label>
              <label>Country you work from<select required value={p.country.code} onChange={(e) => set({ country: COUNTRIES.find((c) => c.code === e.target.value) ?? p.country })}><option value="" disabled>Choose</option>{COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select></label>
              <label>City<input value={p.city} onChange={(e) => set({ city: e.target.value })} /></label>
              <label>Years of experience<input type="number" min={0} max={60} step="0.5" value={p.yearsExperience} onChange={(e) => set({ yearsExperience: Number(e.target.value) })} /></label>
            </div>
            <div className="stack">
              <ListField label="Links" hint="one full address per line: LinkedIn, GitHub, portfolio" mode="lines" value={p.links.map((l) => l.url)} onChange={(urls) => set({ links: urls.map((url) => ({ label: url, url })) })} />
              <label>Summary <span className="hint">two or three sentences for the top of your CV</span><textarea value={p.summary} onChange={(e) => set({ summary: e.target.value })} /></label>
              <label>Availability <span className="hint">a sentence for your letters, e.g. I can start in two weeks.</span><input value={p.availability} onChange={(e) => set({ availability: e.target.value })} /></label>
              <ListField label="Skills" hint="separate with commas" mode="commas" value={p.skills.flatMap((g) => g.items)} onChange={(items) => {
                // Keep the groups from the CV; anything new joins the last one.
                const keep = new Set(items);
                const groups = p.skills.map((g) => ({ ...g, items: g.items.filter((i) => keep.has(i)) }));
                const known = new Set(groups.flatMap((g) => g.items));
                const added = items.filter((i) => !known.has(i));
                if (added.length) { const last = groups.at(-1); if (last) last.items.push(...added); else groups.push({ group: "Skills", items: added }); }
                set({ skills: groups.filter((g) => g.items.length) });
              }} />
            </div>
          </section>
          <Roles title="Experience" addLabel="Add job" roles={p.experience} onChange={(experience) => set({ experience })} />
          <Roles title="Projects" addLabel="Add project" roles={p.projects} onChange={(projects) => set({ projects })} />
          <section className="block">
            <div className="stack" style={{ marginTop: 0 }}>
              <ListField label="Education" hint="one per line" mode="lines" value={p.education} onChange={(education) => set({ education })} />
              <ListField label="Certificates" hint="one per line" mode="lines" value={p.certifications} onChange={(certifications) => set({ certifications })} />
            </div>
          </section>
          <div className="savebar"><button className="primary">{fromCv ? "Yes, that’s me" : "Continue"}</button><button type="button" className="plain" onClick={() => move(0)}>Back</button><Message result={problem} /></div>
        </form>
      )}

      {step === 2 && (
        <form className="sheet slip stack" onSubmit={(e) => {
          e.preventDefault();
          if (typing.trim()) return addOwn();
          if (!chosen) return complain("Pick at least one, or type your own.");
          move(3);
        }}>
          <p style={{ fontSize: 18 }}>Pick up to five. Each one gets its own search.</p>
          <div className="picks" role="group" aria-label="Job types">
            {JOB_TYPES.map((t) => {
              const on = picked.includes(t.name);
              return <button type="button" key={t.name} aria-pressed={on} disabled={!on && chosen >= 5} onClick={() => { setProblem(null); setPicked(on ? picked.filter((x) => x !== t.name) : [...picked, t.name]); }}>{t.name}</button>;
            })}
            {own.map((t) => <button type="button" key={t} aria-pressed="true" aria-label={`Remove ${t}`} onClick={() => setOwn(own.filter((x) => x !== t))}>{t}</button>)}
          </div>
          <div className="row" style={{ alignItems: "end" }}>
            <label style={{ flex: "1 1 240px" }}>Something else<input maxLength={60} value={typing} disabled={chosen >= 5} placeholder="Type a job title" onChange={(e) => setTyping(e.target.value)} /></label>
            <button type="button" disabled={!typing.trim()} onClick={addOwn}>Add</button>
          </div>
          <Message result={problem} />
          <div className="row"><button className="primary big">Continue</button><button type="button" className="plain" onClick={() => move(1)}>Back</button></div>
        </form>
      )}

      {step === 3 && (
        <form className="sheet slip stack" onSubmit={(e) => { e.preventDefault(); finish(); }}>
          {autoSearch && <SearchHour value={hour} onChange={setHour} />}
          <label>Most applications to approve in a day
            <input type="number" required min={1} max={100} value={limit} onChange={(e) => setLimit(Number(e.target.value))} />
            <span className="hint" style={{ display: "block", marginTop: 6 }}>A few good ones usually beat a lot of rushed ones. The most is 100.</span>
          </label>
          <Message result={problem} />
          <div className="row"><button className="primary big" disabled={busy}>{busy ? "Setting up…" : "Finish"}</button><button type="button" className="plain" disabled={busy} onClick={() => move(2)}>Back</button></div>
        </form>
      )}
    </div>
  );
}
