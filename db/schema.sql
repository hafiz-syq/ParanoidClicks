-- ParanoidClicks — Neon schema
-- Run this in the Neon SQL Editor (once per database) before deploying.
-- File: db/schema.sql
--
-- Used by: api/room.ts (Edge Function) via DATABASE_URL.

create table if not exists rooms (
  code        text primary key,
  session     jsonb not null,
  version     bigint not null default 0,
  edit_key    text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Optional: speed up the "last touched" lookups / cleanup scans.
create index if not exists rooms_updated_at_idx
  on rooms (updated_at);

-- Cleanup runs daily through the Vercel Cron in vercel.json
-- (GET /api/prune, 04:00 UTC). It drops rooms whose updated_at is older than
-- ROOM_TTL_HOURS (default 24), so a reused 4-character code cannot hand a guest
-- an old session that is still playing. Same statement, if you prefer it here:
-- delete from rooms where updated_at < now() - interval '24 hours';
