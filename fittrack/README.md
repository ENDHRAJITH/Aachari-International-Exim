# FitTrack AI

A personal gym coach, workout planner, nutrition tracker, body transformation tracker and habit tracker.
Next.js 16 (App Router) + TypeScript + Tailwind 4 + Supabase (Postgres, Auth, Storage, RLS), installable as a PWA.

This app lives in the `fittrack/` folder and is **completely separate** from the Aachari International Exim
website at the repository root: it has its own `package.json`, its own Supabase project and its own deployment.

## Features

| Area | What it does |
| --- | --- |
| Dashboard | Greeting, today's workout (start/resume), quick actions, 12 daily stats, weekly schedule, habits / rest-day checklist |
| Workouts | Default 5-day split (Mon–Fri), Saturday recovery, Sunday rest. Editable per day: exercises, sets, reps, rest, order. Adapts to experience, equipment and injuries |
| Live tracker | Weight / reps / RIR per set, saved the moment a set is completed. Rest timer, skip / replace / add exercise, finish summary with PRs and comparison with last time |
| Progressive overload | Double-progression suggestions with RIR and session difficulty. Suggestions only; weights never change automatically |
| Exercise library | 50 seeded exercises with instructions, cues, common mistakes and alternatives, plus your own custom exercises |
| Nutrition | 7 meal slots, Indian food database with a source on every value, serving scaling, editable foods (shared foods are copied before editing), copy previous day |
| Water / Sleep | Quick add, goal and 14-day chart. Sleep duration, quality, weekly and monthly averages, bedtime consistency chart |
| Body progress | Weight and measurements in metric or imperial, trend charts with a rolling average, monthly comparison, private progress photos with side-by-side compare. Body fat is never estimated from photos |
| Habits | Default and custom habits per weekday, 7-day grid, archive and delete |
| Analytics | Weekly completion (rest days excluded), volume, sets per muscle, nutrition, sleep, water, weight (fluctuation-aware wording), rule-based suggestions |
| AI coach | Server-side Claude call grounded in your logs. Never diagnoses and never suggests training through pain or extreme diets. Rule-based insights stay available when the AI isn't configured |

## Setup

```bash
cd fittrack
npm install
cp .env.example .env.local   # fill in the values
npm run dev
```

1. **Create a new Supabase project.** Don't reuse the export website's project.
2. **Run the migrations in order.** Use the SQL editor, or `supabase db push` with the Supabase CLI:
   - `supabase/migrations/20261219000001_schema.sql`: tables, constraints, triggers.
   - `supabase/migrations/20261219000002_rls.sql`: RLS policies and the private `progress-photos` storage bucket.
   - `supabase/migrations/20261219000003_seed.sql`: shared exercises and foods. It is safe to re-run.
3. **Configure Auth** (Authentication → URL configuration):
   - Set the Site URL to `NEXT_PUBLIC_SITE_URL`.
   - Add `<site>/auth/callback` to the redirect URLs.
4. **Add `ANTHROPIC_API_KEY`** if you want the AI coach. It is only read on the server (in `app/api/coach/route.ts`).

The seed SQL is generated from `scripts/seed-data/*.mjs`. After editing those files, run `npm run seed:build`.

### AI coach notes
- The default model is `claude-opus-5-5`; override it with `ANTHROPIC_MODEL`.
- Replies are streamed and use adaptive thinking.
- **Server-side fallback is enabled** (`fallbacks: "default"`, beta `server-side-fallback-2026-07-01`). If the model declines a request, the API retries on a fallback model and the UI replaces the partial reply.
- Each request includes a compact JSON summary of the user's last two weeks of logs. Requests are throttled to 40 per user per hour on each server instance.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js |
| `npm run typecheck` | `next typegen` + `tsc --noEmit` |
| `npm run lint` | ESLint (Next core-web-vitals + TypeScript) |
| `npm test` | Unit tests for calculations, overload, units, dates and plan adaptation (Node test runner) |
| `./supabase/tests/run.sh` | Applies all migrations to a throwaway database on plain PostgreSQL 15+ and checks RLS isolation (`PGHOST=… PGUSER=… ./supabase/tests/run.sh`) |

## Deployment (Vercel)

Create a **separate** Vercel project from this repository:
1. Set **Root Directory** to `fittrack`.
2. Add the environment variables from `.env.example`.
3. Set `NEXT_PUBLIC_SITE_URL` to the production URL, and add that URL's `/auth/callback` to the Supabase redirect URLs.

## Design decisions

- **Units:** everything is stored in metric (kg, cm). Imperial is display and input only.
- **Time zone:** "today" is computed in the browser's time zone, sent in a `tz` cookie (defaults to Asia/Kolkata).
- **Rest days:** weekdays without training never count as missed. Streaks skip them.
- **Nutrition values:**
  - Every food has a `source`.
  - Log entries keep a snapshot, so editing or deleting a food never changes history.
  - Recipe dishes are labelled as estimates.
- **Offline:**
  - Pages you've visited can be viewed offline (read-only).
  - Writes are refused with a clear message rather than queued or faked.
  - Cached pages are cleared when you reach the login page.
- **Safety:** calorie targets can't be set below the estimated BMR. All targets are shown as estimates, with a disclaimer.

## Roadmap

- Supabase-generated database types.
- Plate calculator and warm-up set generator.
- Barcode scanning for packaged foods.
- Step count import (Health Connect).
- E2E tests against a local Supabase stack.
