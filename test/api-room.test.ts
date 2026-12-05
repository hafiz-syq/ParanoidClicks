import { beforeEach, describe, expect, it, vi } from 'vitest';

const fake = vi.hoisted(() => {
  const state = {
    exists: true,
    denyCreate: false,
    broken: false,
    missingCreatedAt: false,
    version: 0,
    now: Date.now(),
    rooms: new Map<string, { session: unknown; editKey: string; updatedAt: number }>(),
    queries: [] as string[],
  };
  const missingTable = () =>
    Object.assign(new Error('relation "rooms" does not exist'), { code: '42P01' });
  const tagged = (strings: TemplateStringsArray, ...values: unknown[]) => {
    const text = strings.join('?').trim().toLowerCase();
    state.queries.push(text);
    if (state.broken) return Promise.reject(new Error('getaddrinfo ENOTFOUND host'));
    if (text.startsWith('create table')) {
      if (state.denyCreate) return Promise.reject(new Error('permission denied for schema public'));
      state.exists = true;
      return Promise.resolve([]);
    }
    if (!state.exists) return Promise.reject(missingTable());
    if (text.startsWith('create index')) return Promise.resolve([]);
    if (text.startsWith('alter table')) {
      if (text.includes('created_at')) state.missingCreatedAt = false;
      return Promise.resolve([]);
    }
    if (state.missingCreatedAt) {
      return Promise.reject(
        Object.assign(new Error('column "created_at" does not exist'), { code: '42703' }),
      );
    }
    if (text.startsWith('select')) {
      const code = String(values[0]);
      const entry = state.rooms.get(code);
      return Promise.resolve(entry === undefined ? [] : [{ session: entry.session, version: state.version }]);
    }
    if (text.startsWith('insert')) {
      const code = String(values[0]);
      const editKey = String(values[2] ?? '');
      const existing = state.rooms.get(code);
      const stale = existing !== undefined && state.now - existing.updatedAt > 60 * 60 * 1000;
      // Mirrors the handler's on-conflict guard: a room keeps its first key,
      // unless it has been untouched for an hour, in which case it can be
      // reclaimed by any valid key (host lost localStorage).
      if (existing && existing.editKey !== editKey && !stale) return Promise.resolve([]);
      state.rooms.set(code, {
        session: JSON.parse(String(values[1]).replace(/::jsonb$/, '')),
        editKey: stale ? editKey : (existing?.editKey || editKey),
        updatedAt: state.now,
      });
      state.version += 1;
      return Promise.resolve([{ version: state.version }]);
    }
    return Promise.resolve([]);
  };
  return { state, tagged };
});

vi.mock('@neondatabase/serverless', () => ({ neon: () => fake.tagged }));

const base = 'http://local/api/room';
let handler: (request: Request) => Promise<Response>;

const get = (query: string) => handler(new Request(`${base}?${query}`));
const KEY = 'ab'.repeat(16);
const post = (query: string, body: unknown, key: string | null = KEY) =>
  handler(new Request(`${base}?${query}`, {
    method: 'POST',
    body: JSON.stringify(body),
    headers: key ? { 'x-edit-key': key } : {},
  }));

beforeEach(async () => {
  process.env.DATABASE_URL = 'postgresql://user:pass@host/db?sslmode=require';
  fake.state.exists = true;
  fake.state.denyCreate = false;
  fake.state.broken = false;
  fake.state.missingCreatedAt = false;
  fake.state.version = 0;
  fake.state.now = Date.now();
  fake.state.rooms.clear();
  fake.state.queries = [];
  handler = (await import('../api/room')).default;
});

describe('api/room', () => {
  it('rejects a request without a room code', async () => {
    const response = await get('version=-1');
    expect(response.status).toBe(400);
  });

  it('returns 503 when DATABASE_URL is missing', async () => {
    delete process.env.DATABASE_URL;
    const response = await get('room=AB12&version=-1');
    expect(response.status).toBe(503);
  });

  it('POST writes the session and GET returns it after the version changes', async () => {
    const written = await post('room=AB12', { session: { bpm: 120, playing: false } });
    expect(written.status).toBe(200);
    const stale = await get('room=AB12&version=1');
    expect((await stale.json()).session).toBeNull();
    const fresh = await get('room=AB12&version=-1');
    const body = await fresh.json();
    expect(body.version).toBe(1);
    expect(body.session).toEqual({ bpm: 120, playing: false });
  });

  it('auto-creates a missing table and retries once', async () => {
    fake.state.exists = false;
    const response = await get('room=AB12&version=-1');
    expect(response.status).toBe(200);
    expect((await response.json()).version).toBe(0);
    expect(fake.state.queries.some((query) => query.startsWith('create table'))).toBe(true);
    expect(fake.state.queries.some((query) => query.startsWith('create index'))).toBe(true);
    expect(fake.state.queries.find((query) => query.startsWith('create table'))).toContain('created_at');
  });

  it('migrates an older table until created_at exists', async () => {
    fake.state.missingCreatedAt = true;
    const response = await get('room=AB12&version=-1');
    expect(response.status).toBe(200);
    expect(fake.state.queries.some((query) => query.includes('created_at'))).toBe(true);
    expect(fake.state.missingCreatedAt).toBe(false);
  });

  it('reports 500 when the database cannot be reached', async () => {
    fake.state.broken = true;
    const response = await get('room=AB12&version=-1');
    expect(response.status).toBe(500);
  });

  it('reports 500 when the schema cannot be created', async () => {
    fake.state.exists = false;
    fake.state.denyCreate = true;
    const response = await get('room=AB12&version=-1');
    expect(response.status).toBe(500);
  });

  it('stores the session exactly as pushed so the host owns the clock conversion', async () => {
    const stepTimeMs = Date.now();
    await post('room=AB12', { session: { bpm: 120, playing: true, step: 3, stepTimeMs, startAtHostMs: stepTimeMs } });
    const stored = fake.state.rooms.get('AB12')?.session as { stepTimeMs: number; startAtHostMs: number };
    expect(stored.stepTimeMs).toBe(stepTimeMs);
    expect(stored.startAtHostMs).toBe(stepTimeMs);
  });

  it('rejects a write without the host edit key', async () => {
    const response = await post('room=AB12', { session: { bpm: 120 } }, null);
    expect(response.status).toBe(403);
    expect(fake.state.rooms.has('AB12')).toBe(false);
  });

  it('keeps the key claimed by the first write and refuses another one', async () => {
    expect((await post('room=AB12', { session: { bpm: 120 } })).status).toBe(200);
    const hijack = await post('room=AB12', { session: { bpm: 300 } }, 'cd'.repeat(16));
    expect(hijack.status).toBe(403);
    const stored = fake.state.rooms.get('AB12')?.session as { bpm: number };
    expect(stored.bpm).toBe(120);
  });

  it('reclaims a stale room (host lost localStorage) with a new key', async () => {
    // First host claims the room.
    expect((await post('room=AB12', { session: { bpm: 120 } })).status).toBe(200);
    // Simulate an hour of inactivity.
    fake.state.now += 60 * 60 * 1000 + 1;
    // A new key (host lost localStorage) can now reclaim the room.
    const reclaim = await post('room=AB12', { session: { bpm: 200 } }, 'cd'.repeat(16));
    expect(reclaim.status).toBe(200);
    const stored = fake.state.rooms.get('AB12')?.session as { bpm: number };
    expect(stored.bpm).toBe(200);
  });

  it('does not reclaim an active room even with a different key', async () => {
    expect((await post('room=AB12', { session: { bpm: 120 } })).status).toBe(200);
    // Only 5 minutes later — room is still active.
    fake.state.now += 5 * 60 * 1000;
    const hijack = await post('room=AB12', { session: { bpm: 300 } }, 'cd'.repeat(16));
    expect(hijack.status).toBe(403);
    const stored = fake.state.rooms.get('AB12')?.session as { bpm: number };
    expect(stored.bpm).toBe(120);
  });

  it('still reads a room without a key', async () => {
    await post('room=AB12', { session: { protocol: 2, bpm: 120 } });
    const response = await get('room=AB12&version=-1');
    expect(response.status).toBe(200);
    expect((await response.json()).session.protocol).toBe(2);
  });
});
