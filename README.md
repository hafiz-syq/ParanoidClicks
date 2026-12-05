# ParanoidClicks

Zero-cost, cross-platform multi-user web metronome. Vite + React 19 + TypeScript,
synthesized clicks from a Blob Web Worker driven by `AudioContext.currentTime`, and
cross-device room sync through a Vercel Edge Function backed by Neon Postgres.

## Local

```bash
npm install
cp .env.example .env   # fill DATABASE_URL (optional)
npm run dev            # http://127.0.0.1:5173
```

`npm run build` runs `tsc --noEmit` and `vite build`.

## Neon setup (one database per project)

1. Create a free project at [neon.tech](https://neon.tech) — no card required.
2. Copy the connection string (`postgresql://...?...sslmode=require`).
3. Optional: run [`db/schema.sql`](db/schema.sql) in the Neon SQL Editor. The Edge
   Function creates the `rooms` table and its index on first use if it is missing.
4. Put it in `.env` as `DATABASE_URL` for local development.

## Vercel deployment

1. Import the repo at [vercel.com/new](https://vercel.com/new). `vercel.json` pins
   the Vite build (`npm run build` → `dist`), so no framework tweaks are needed.
2. Project → Settings → Environment Variables: add `DATABASE_URL` with the Neon
   connection string for **Production** and **Preview**. It is server-side only, so
   it must not be prefixed with `VITE_`.
3. Deploy. `api/room.ts` is detected as an Edge Function (`export const config`),
   so no extra rewrites are needed; the app routes by hash (`#room=CODE`).
4. Verify after the first deploy:
   `https://<project>.vercel.app/api/room?room=TEST&version=-1`
   - `200` → the Edge Function reached Neon (the table is created if absent).
   - `503` → `DATABASE_URL` is missing for that environment.
   - `500` → Neon is unreachable or the schema could not be created.

### Stale room cleanup

`vercel.json` registers a daily Vercel Cron (`0 4 * * *`) that calls
`GET /api/prune`; it deletes rooms whose `updated_at` is older than
`ROOM_TTL_HOURS` (default 24, clamped to 30 days), so a reused 4-character code
reads as a fresh room instead of an old session still marked playing. Add
`CRON_SECRET` for Production to require `Authorization: Bearer <secret>`; leave
it unset and the endpoint stays open but can still only delete already-expired
rooms. `created_at` records when a code was first claimed.

### Deploying from the CLI instead of the dashboard

`vercel build` / `vercel --yes` derive the project name from the local folder
name. This checkout lives under a parent folder with a space
(`D:\Project App\ParanoidClicks`), which the CLI turns into an invalid name, so
the first CLI run fails with `Project names ... cannot contain '---'`. Either
import the repo in the dashboard (unaffected), or link once from a path without
spaces: `vercel link --project paranoid-clicks`, then `vercel build`.

## Sync model

`POST /api/room?room=CODE` writes `{ session }` and bumps `version`; guests
`GET /api/room?room=CODE&version=N` and use the median of several round trips to
estimate the clock offset. Timing itself stays local: the host only shares BPM,
start time and the beat anchor. Polling stops entirely inside a room only when
`DATABASE_URL` is absent, in which case the header shows `LOCAL BUS`.
