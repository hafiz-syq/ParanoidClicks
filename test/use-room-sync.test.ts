// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useRoomSync } from '../src/lib/useRoomSync';

const link = vi.hoisted(() => ({
  transport: 'NEON EDGE',
  push: (async () => true) as (session: unknown) => Promise<boolean>,
  pull: (): Promise<{ version: number; session: unknown; sample: number }> =>
    Promise.reject(new Error('link down')),
}));

vi.mock('../src/lib/realtime', () => ({
  openLink: async () => ({
    transport: link.transport,
    pull: () => link.pull(),
    push: (session: unknown) => link.push(session),
    close: () => undefined,
  }),
}));

const flush = () => act(async () => { await vi.advanceTimersByTimeAsync(0); });
const advance = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

beforeEach(() => {
  vi.useFakeTimers();
  link.transport = 'NEON EDGE';
  link.pull = () => Promise.reject(new Error('link down'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useRoomSync', () => {
  it('reports linkLost on the third failed poll and clears it on recovery', async () => {
    const { result } = renderHook(() => useRoomSync('DEV7', false));
    await flush();
    expect(result.current.transport).toBe('NEON EDGE');
    expect(result.current.linkLost).toBe(false);
    expect(result.current.locked).toBe(false);

    await advance(200);
    expect(result.current.linkLost).toBe(false);

    await advance(200);
    expect(result.current.linkLost).toBe(true);
    expect(result.current.locked).toBe(false);

    link.pull = () => Promise.resolve({ version: 1, session: null, sample: 0 });
    await advance(200);
    expect(result.current.linkLost).toBe(false);
    expect(result.current.locked).toBe(true);
  });

  it('never flags linkLost for a LOCAL BUS link', async () => {
    link.transport = 'LOCAL BUS';
    const { result } = renderHook(() => useRoomSync('DEV7', false));
    await flush();
    expect(result.current.transport).toBe('LOCAL BUS');
    await advance(2000);
    expect(result.current.linkLost).toBe(false);
  });

  it('debounces host pushes but sends play immediately', async () => {
    const pushes: Array<{ bpm?: number; playing?: boolean }> = [];
    link.push = async (session) => { pushes.push(session as { bpm?: number }); return true; };
    const { result } = renderHook(() => useRoomSync('DEV7', true));
    await flush();
    await advance(700);
    expect(pushes).toHaveLength(1);

    await act(async () => { result.current.patch({ bpm: 121 }); });
    await act(async () => { result.current.patch({ bpm: 122 }); });
    await advance(200);
    expect(pushes).toHaveLength(1);
    await advance(450);
    expect(pushes).toHaveLength(2);
    expect(pushes[1].bpm).toBe(122);

    await act(async () => { result.current.start(); });
    await flush();
    expect(pushes).toHaveLength(3);
    expect(pushes[2].playing).toBe(true);
  });

  it('keeps the host locked without polling', async () => {
    const { result } = renderHook(() => useRoomSync('DEV7', true));
    await flush();
    await advance(2000);
    expect(result.current.locked).toBe(true);
    expect(result.current.linkLost).toBe(false);
  });
});
