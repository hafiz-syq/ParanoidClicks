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


// Only the hash is stored, so a database dump does not hand out write access.
const digest = async (value: string) => {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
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
      const key = request.headers.get('x-edit-key') ?? '';
      if (!/^[a-f0-9]{32}$/i.test(key)) return json({ error: 'edit key required' }, 403);
      const keyHash = await digest(key);
      // A room that has not been touched for RECLAIM_HOURS can be reclaimed by
      // any valid key, so a host that lost localStorage (cleared cookies, new
      // device) is not locked out forever. Active rooms keep their owner.
      const rows = await sql`
        insert into rooms (code, session, version, edit_key, created_at, updated_at)
        values (${code}, ${JSON.stringify(body.session)}::jsonb, 1, ${keyHash}, now(), now())
        on conflict (code) do update
          set session = excluded.session,
              version = rooms.version + 1,
              edit_key = case
                when rooms.updated_at < now() - interval '1 hour' then excluded.edit_key
                else coalesce(rooms.edit_key, excluded.edit_key)
              end,
              updated_at = now()
          where rooms.edit_key is null
             or rooms.edit_key = excluded.edit_key
             or rooms.updated_at < now() - interval '1 hour'
        returning version`;
      const row = rows[0] as { version: number | string } | undefined;
      // No row updated means the room already belongs to another key.
      if (!row) return json({ error: 'edit key rejected' }, 403);
      return json({ version: Number(row.version), session: null, serverNow: Date.now() });
    }

    return json({ error: 'method not allowed' }, 405);
  };

  try {
    return await run();
  } catch {
    return json({ error: 'database unavailable (check Neon connection and schema)' }, 500);
  }
}
