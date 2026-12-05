import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openLink } from '../src/lib/realtime';
import { PROTOCOL } from '../src/lib/roomTypes';

const NOW = 1_000_000;
const SERVER_NOW = NOW - 600;
const session = { protocol: PROTOCOL, bpm: 120, beatsPerBar: 4, subdivision: 1, playing: true, startAtHostMs: 500_000, step: 3, stepTimeMs: 499_000 };

const respond = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });

let bodies: unknown[] = [];
let status = 200;

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  bodies = [];
  status = 200;
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
    if (init?.method === 'POST') bodies.push(JSON.parse(String(init.body)));
    return respond({ version: 3, session, serverNow: SERVER_NOW }, status);
  }));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('openLink', () => {
  it('serves the first pull from the open probe instead of a second GET', async () => {
    const link = await openLink('AB12');
    const first = await link.pull(0);
    expect(first?.version).toBe(3);
    expect(first?.session).toEqual(session);
    expect(vi.mocked(fetch)).toHaveBeenCalledTimes(1);
    link.close();
  });

  it('converts the anchor with the skew measured on the open response', async () => {
    const link = await openLink('AB12');
    expect(await link.push(session)).toBe(true);
    const sent = (bodies[0] as { session: { protocol: number; startAtHostMs: number; stepTimeMs: number } }).session;
    expect(sent.startAtHostMs).toBe(500_000 - 600);
    expect(sent.stepTimeMs).toBe(499_000 - 600);
    expect(sent.protocol).toBe(PROTOCOL);
    link.close();
  });

  it('falls back to the local bus when the room probe fails', async () => {
    status = 503;
    const offline = await openLink('AB12');
    expect(offline.transport).toBe('LOCAL BUS');
    offline.close();
    status = 500;
    const broken = await openLink('AB12');
    expect(broken.transport).toBe('DB ERROR');
    broken.close();
  });
});
