import { beforeEach, describe, expect, it, vi } from 'vitest';

const fake = vi.hoisted(() => {
  const state = {
    exists: true,
    broken: false,
    stale: [] as string[],
    queries: [] as string[],
    params: [] as unknown[],
  };
  const tagged = (strings: TemplateStringsArray, ...values: unknown[]) => {
    const text = strings.join('?').trim().toLowerCase();
    state.queries.push(text);
    state.params.push(...values);
    if (state.broken) return Promise.reject(new Error('getaddrinfo ENOTFOUND host'));
    if (!state.exists) {
      return Promise.reject(
        Object.assign(new Error('relation "rooms" does not exist'), { code: '42P01' }),
      );
    }
    if (text.startsWith('delete')) return Promise.resolve(state.stale.map((code) => ({ code })));
    return Promise.resolve([]);
  };
  return { state, tagged };
});

vi.mock('@neondatabase/serverless', () => ({ neon: () => fake.tagged }));

const base = 'http://local/api/prune';
let handler: (request: Request) => Promise<Response>;
const call = (init?: RequestInit) => handler(new Request(base, init));

beforeEach(async () => {
  process.env.DATABASE_URL = 'postgresql://user:pass@host/db?sslmode=require';
  delete process.env.CRON_SECRET;
  delete process.env.ROOM_TTL_HOURS;
  fake.state.exists = true;
  fake.state.broken = false;
  fake.state.stale = [];
  fake.state.queries = [];
  fake.state.params = [];
  handler = (await import('../api/prune')).default;
});

describe('api/prune', () => {
  it('deletes rooms older than the default 24 hour TTL', async () => {
    fake.state.stale = ['AB12', 'ZZ99'];
    const response = await call();
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.pruned).toBe(2);
    expect(body.ttlHours).toBe(24);
    expect(fake.state.queries[0]).toContain('delete from rooms');
    expect(fake.state.queries[0]).toContain('updated_at <');
    expect(fake.state.params).toEqual([24]);
  });

  it('honours ROOM_TTL_HOURS', async () => {
    process.env.ROOM_TTL_HOURS = '6';
    const body = await (await call()).json();
    expect(body.ttlHours).toBe(6);
    expect(fake.state.params).toEqual([6]);
  });

  it('requires the cron secret once CRON_SECRET is configured', async () => {
    process.env.CRON_SECRET = 's3cret';
    expect((await call()).status).toBe(401);
    expect(fake.state.queries).toHaveLength(0);
    const authorized = await call({ headers: { authorization: 'Bearer s3cret' } });
    expect(authorized.status).toBe(200);
  });

  it('rejects methods other than GET', async () => {
    expect((await call({ method: 'POST' })).status).toBe(405);
  });

  it('returns 503 without DATABASE_URL', async () => {
    delete process.env.DATABASE_URL;
    expect((await call()).status).toBe(503);
  });

  it('reports zero pruned when the table does not exist yet', async () => {
    fake.state.exists = false;
    const response = await call();
    expect(response.status).toBe(200);
    expect((await response.json()).pruned).toBe(0);
  });

  it('reports 500 when the database cannot be reached', async () => {
    fake.state.broken = true;
    expect((await call()).status).toBe(500);
  });
});
