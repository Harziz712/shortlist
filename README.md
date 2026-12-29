# Shortlist (working name)

Finds jobs that match your tracks, removes ones that don't accept your country, and prepares a CV and letter for each. Nothing goes out without your approval.

## Run it

Needs Node 22 or newer (`node -v`).

```
npm install
npm run demo   # try it with made-up jobs
npm run dev    # the real thing
```

Open http://localhost:3000. No database to install: it uses Postgres built into the app and saves to `.data/`. Delete that folder to start again.

Fill in your details on the Setup page. To start from a file instead, copy `data/profile.example.json` to `data/profile.json` before the first run. That file and `.data/` are ignored by git, so your details stay on your computer.

### Optional: AI

Copy `.env.example` to `apps/web/.env.local` and add an Anthropic API key. This turns on "Rewrite with AI" and filling in Setup from an uploaded CV. Both send your CV details to Anthropic, and usage is billed to your key. Without a key, letters come from a template.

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

## Before putting it online

It has no sign-in and only listens on your own computer. Before hosting it: add accounts (`currentUserId()` in `apps/web/src/lib/env.ts` is the one place to change), set `DATABASE_URL`, move searching to a background worker, and add privacy terms and data deletion. Ask Himalayas about automated applying in a product with many users.
