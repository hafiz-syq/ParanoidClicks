import { neon } from '@neondatabase/serverless';

export const config = { runtime: 'edge' };

const HEADERS = { 'content-type': 'application/json', 'cache-control': 'no-store' };

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: HEADERS });

const readDatabaseUrl = (): string | undefined =>
  (globalThis as unknown as { process?: { env?: Record<string, string | undefined> } }).process?.env
    ?.DATABASE_URL;

const readCode = (value: unknown): string | null => {
  const code = typeof value === 'string' ? value.toUpperCase().trim() : '';
  return /^[A-Z0-9]{3,8}$/.test(code) ? code : null;
};

const isMissingTable = (err: unknown): boolean => {
  const e = err as { code?: string; message?: string } | null;
  if (e?.code === '42P01') return true;
  const msg = String(e?.message ?? err ?? '').toLowerCase();
  return msg.includes('does not exist') && (msg.includes('rooms') || msg.includes('relation'));
};

export default async function handler(request: Request): Promise<Response> {
  const databaseUrl = readDatabaseUrl();
  if (!databaseUrl) return json({ error: 'DATABASE_URL is not set' }, 503);

  const url = new URL(request.url);
  const body = request.method === 'POST'
    ? ((await request.json().catch(() => null)) as { room?: unknown; session?: unknown } | null)
    : null;
  const code = readCode(url.searchParams.get('room') ?? body?.room);
  if (!code) return json({ error: 'room code required' }, 400);

  const sql = neon(databaseUrl);

  const run = async (): Promise<Response> => {
    if (request.method === 'GET') {
      const since = Number(url.searchParams.get('version') ?? -1);
      const rows = await sql`select session, version from rooms where code = ${code}`;
      if (rows.length === 0) return json({ version: 0, session: null, serverNow: Date.now() });
      const row = rows[0] as { session: unknown; version: number | string };
      const version = Number(row.version);
      return json({
        version,
        session: version === since ? null : row.session,
        serverNow: Date.now(),
      });
    }

    if (request.method === 'POST') {
      if (typeof body?.session !== 'object' || body.session === null) {
        return json({ error: 'session required' }, 400);
      }
      const rows = await sql`
        insert into rooms (code, session, version, updated_at)
        values (${code}, ${JSON.stringify(body.session)}::jsonb, 1, now())
        on conflict (code) do update
          set session = excluded.session,
              version = rooms.version + 1,
              updated_at = now()
        returning version`;
      const row = rows[0] as { version: number | string };
      return json({ version: Number(row.version), session: null, serverNow: Date.now() });
    }

    return json({ error: 'method not allowed' }, 405);
  };

  try {
    return await run();
  } catch (err) {
    if (isMissingTable(err)) {
      try {
        await sql`create table if not exists rooms (code text primary key, session jsonb not null, version bigint not null default 0, updated_at timestamptz not null default now())`;
        await sql`create index if not exists rooms_updated_at_idx on rooms (updated_at)`;
        return await run();
      } catch {
        return json({ error: 'database unavailable (schema auto-create failed)' }, 500);
      }
    }
    return json({ error: 'database unavailable (check Neon connection)' }, 500);
  }
}
