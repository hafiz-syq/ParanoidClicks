// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrecisionMetronome } from '../src/lib/audioEngine';
import { useDrift } from '../src/lib/useDrift';

const ANCHOR = 5_000;
const STEP_MS = 500;

const stub = (phase: number) => {
  const engine = {
    bpm: 120,
    subdivision: 1,
    gridNow: () => ({ step: 12, timeMs: ANCHOR + 12 * STEP_MS + phase }),
  };
  return engine as unknown as PrecisionMetronome;
};

const advance = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useDrift', () => {
  it('reports the phase against the anchor grid of the current step', async () => {
    const { result } = renderHook(() => useDrift(stub(0), ANCHOR, true));
    expect(result.current).toBe(0);
    await advance(500);
    expect(result.current).toBe(0);
  });

  it('follows a beat that lands late or early', async () => {
    let phase = 45;
    const engine = stub(phase);
    const { result } = renderHook(() => useDrift(engine, ANCHOR, true));
    expect(result.current).toBe(45);
    (engine as unknown as { gridNow: () => { step: number; timeMs: number } }).gridNow = () => ({
      step: 12,
      timeMs: ANCHOR + 12 * STEP_MS - 80,
    });
    await advance(2000);
    expect(result.current).toBe(-80);
  });

  it('damps a single sample that jumps', async () => {
    let phase = 0;
    const engine = stub(0);
    (engine as unknown as { gridNow: () => { step: number; timeMs: number } }).gridNow = () => ({
      step: 12,
      timeMs: ANCHOR + 12 * STEP_MS + phase,
    });
    const { result } = renderHook(() => useDrift(engine, ANCHOR, true));
    await advance(1500);
    expect(result.current).toBe(0);
    phase = 70;
    await advance(500);
    expect(result.current).toBe(0);
    await advance(1500);
    expect(result.current).toBe(70);
  });

  it('clears the readout when the room is not playing', () => {
    const { result } = renderHook(() => useDrift(stub(30), ANCHOR, false));
    expect(result.current).toBeNull();
  });
});
