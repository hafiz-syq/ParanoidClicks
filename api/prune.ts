import { neon } from '@neondatabase/serverless';

export const config = { runtime: 'edge' };

const HEADERS = { 'content-type': 'application/json', 'cache-control': 'no-store' };
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: HEADERS });

const readEnv = (): Record<string, string | undefined> =>
  (globalThis as unknown as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};

const DEFAULT_TTL_HOURS = 24;
const MAX_TTL_HOURS = 24 * 30;

const ttlHours = () => {
  const value = Number(readEnv().ROOM_TTL_HOURS);
  return Number.isFinite(value) && value > 0 ? Math.min(value, MAX_TTL_HOURS) : DEFAULT_TTL_HOURS;
};

// Vercel Cron sends `Authorization: Bearer $CRON_SECRET` once that variable is
// set. Without it the endpoint stays open, but it can only ever delete rooms
// already past their TTL, so a stray request cannot take a live session away.
const authorized = (request: Request) => {
  const secret = readEnv().CRON_SECRET;
  return !secret || request.headers.get('authorization') === `Bearer ${secret}`;
};

const isMissingTable = (err: unknown) => {
  const e = err as { code?: string; message?: string } | null;
  if (e?.code === '42703') return false;
  if (e?.code === '42P01') return true;
  const msg = String(e?.message ?? err ?? '').toLowerCase();
  return msg.includes('does not exist') && !msg.includes('column') &&
    (msg.includes('relation') || msg.includes('table'));
};

// Rooms are the only durable state, and a 4-character code is easy to reuse:
// an untouched row would let a later guest join whatever it was playing. A code
// whose row is deleted simply reads as a fresh room (version 0, no session).
export default async function handler(request: Request): Promise<Response> {
  if (request.method !== 'GET') return json({ error: 'method not allowed' }, 405);
  if (!authorized(request)) return json({ error: 'unauthorized' }, 401);

  const databaseUrl = readEnv().DATABASE_URL;
  if (!databaseUrl) return json({ error: 'DATABASE_URL is not set' }, 503);

  const hours = ttlHours();
  const sql = neon(databaseUrl);
  try {
    const rows = await sql`
      delete from rooms
      where updated_at < now() - make_interval(hours => ${Math.round(hours)}::int)
      returning code`;
    return json({ pruned: rows.length, ttlHours: hours, serverNow: Date.now() });
  } catch (err) {
    if (isMissingTable(err)) return json({ pruned: 0, ttlHours: hours, serverNow: Date.now() });
    return json({ error: 'database unavailable (check Neon connection)' }, 500);
  }
}
