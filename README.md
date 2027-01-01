# Landoro

**Go get it.** Finds jobs that match your tracks, removes ones that don't accept your country, and prepares a CV and letter for each. Nothing goes out without your approval.

## Run it

Needs Node 22 or newer (`node -v`).

```
npm install
npm run demo   # try it with made-up jobs
npm run dev    # the real thing
```

Open http://localhost:3000. You start as a new person: upload a CV, check what was read, and choose the jobs you want. Nothing is filled in beforehand.

On your own computer there's no sign-in and no database to install. Everything is saved in `.data/`. To start again, use "Erase everything" in Setup.

### Optional: AI

Copy `.env.example` to `apps/web/.env.local` and add an Anthropic API key. This turns on AI letters and more accurate CV reading. Both send your CV details to Anthropic, and usage is billed to your key. Without a key, CVs are read by simple rules and letters come from a template.

## How it's organised

| Folder | What it does |
|---|---|
| `packages/core` | The brain: job sources, eligibility, scoring, drafts. No framework code, so a phone app, desktop app or background worker can use it. |
| `packages/db` | Database tables and migrations (Drizzle, Postgres). |
| `apps/web` | The Next.js app. `lib/actions.ts` holds everything a button can do. |

Common changes:

- **Teach it a skill:** add a line in `packages/core/src/skills.ts`.
- **Add a job source:** write a function that returns `Job[]` in `packages/core/src/sources`, then call it in `apps/web/src/lib/discover.ts`.
- **Change AI provider:** edit `ask()` in `packages/core/src/ai.ts`.
- **Change a table:** edit `packages/db/src/schema.ts`, then `npm run db:generate`.

Run `npm run check` before committing.

## Rules it follows

- CV text is only picked and reordered from your profile, never invented. Letters are checked for skills that aren't on your CV.
- Himalayas jobs keep their own apply link and a visible link back, and are removed when they expire, as [their API terms](https://himalayas.app/terms#api) ask.
- No LinkedIn or Indeed automation.

## Putting it online

See [docs/deploy.md](docs/deploy.md).
