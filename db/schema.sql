-- ParanoidClicks — Neon schema
-- Run this in the Neon SQL Editor (once per database) before deploying.
-- File: db/schema.sql
--
-- Used by: api/room.ts (Edge Function) via DATABASE_URL.

create table if not exists rooms (
  code        text primary key,
  session     jsonb not null,
  version     bigint not null default 0,
  updated_at  timestamptz not null default now()
);

-- Optional: speed up the "last touched" lookups / cleanup scans.
create index if not exists rooms_updated_at_idx
  on rooms (updated_at);

-- Optional cleanup: drop rooms untouched for 7 days (run manually or via cron).
-- delete from rooms where updated_at < now() - interval '7 days';
