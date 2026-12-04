import { beforeEach, describe, expect, it, vi } from 'vitest';

const fake = vi.hoisted(() => {
  const state = {
    exists: true,
    denyCreate: false,
    broken: false,
    version: 0,
    rooms: new Map<string, unknown>(),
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
    if (text.startsWith('select')) {
      const code = String(values[0]);
      const session = state.rooms.get(code);
      return Promise.resolve(session === undefined ? [] : [{ session, version: state.version }]);
    }
    if (text.startsWith('insert')) {
      const code = String(values[0]);
      state.rooms.set(code, JSON.parse(String(values[1]).replace(/::jsonb$/, '')));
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
const post = (query: string, body: unknown) =>
  handler(new Request(`${base}?${query}`, { method: 'POST', body: JSON.stringify(body) }));

beforeEach(async () => {
  process.env.DATABASE_URL = 'postgresql://user:pass@host/db?sslmode=require';
  fake.state.exists = true;
  fake.state.denyCreate = false;
  fake.state.broken = false;
  fake.state.version = 0;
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

  it('stores the anchor in server time so guests need no RTT/2 offset', async () => {
    const stepTimeMs = Date.now();
    const hostNowMs = stepTimeMs - 5000;
    await post('room=AB12', { session: { bpm: 120, playing: true, step: 3, stepTimeMs, startAtHostMs: stepTimeMs }, hostNowMs });
    const stored = fake.state.rooms.get('AB12') as { stepTimeMs: number; startAtHostMs: number };
    expect(Math.abs(stored.stepTimeMs - (stepTimeMs + 5000))).toBeLessThan(200);
    expect(Math.abs(stored.startAtHostMs - (stepTimeMs + 5000))).toBeLessThan(200);
  });
});
