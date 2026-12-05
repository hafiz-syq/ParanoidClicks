// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrecisionMetronome } from '../src/lib/audioEngine';
import { useRebase } from '../src/lib/useRebase';

const STEP_MS = 500;
const BASE = 10_000;

const makeStub = (slipPerSecond = 0) => {
  const rebases: number[] = [];
  const state = { wall: 0, extra: 0 };
  const engine = {
    bpm: 120,
    subdivision: 1,
    running: true,
    gridNow: () => ({
      step: Math.floor(state.wall / STEP_MS),
      timeMs: BASE + state.wall - (slipPerSecond * state.wall) / 1000 + state.extra,
    }),
    rebase: (delta: number) => {
      rebases.push(delta);
      state.extra += delta;
    },
  };
  return {
    engine: engine as unknown as PrecisionMetronome,
    advance: (ms: number) => { state.wall += ms; },
    jump: (ms: number) => { state.extra += ms; },
    rebases,
  };
};

const step = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useRebase drift governor', () => {
  it('leaves a grid that is not sliding alone', async () => {
    const stub = makeStub(0);
    renderHook(() => useRebase(stub.engine, -800, true));
    for (let i = 0; i < 5; i += 1) {
      stub.advance(1000);
      await step(1000);
    }
    expect(stub.rebases).toEqual([]);
  });

  it('nudges a grid that slides 7 ms a second back onto its start grid', async () => {
    const stub = makeStub(7);
    renderHook(() => useRebase(stub.engine, -800, true));
    for (let i = 0; i < 10; i += 1) {
      stub.advance(1000);
      await step(1000);
    }
    const total = stub.rebases.reduce((sum, value) => sum + value, 0);
    expect(stub.rebases.length).toBeGreaterThan(2);
    expect(stub.rebases.every((value) => value > 0)).toBe(true);
    expect(total).toBeGreaterThan(40);
    expect(total).toBeLessThan(90);
  });

  it('absorbs a sudden grid jump via the median filter (no re-anchor needed)', async () => {
    const stub = makeStub(0);
    renderHook(() => useRebase(stub.engine, -800, true));
    await step(1000);
    stub.advance(1000);
    await step(1000);
    // A restart moves the grid by two steps; the median window of 3 absorbs
    // the single outlier, so no correction is applied and no re-anchor occurs.
    stub.jump(2 * STEP_MS + 40);
    stub.advance(1000);
    await step(1000);
    expect(stub.rebases).toEqual([]);
  });

  it('does not correct a static grid offset', async () => {
    const stub = makeStub(0);
    renderHook(() => useRebase(stub.engine, -800, true));
    await step(1000);
    // A grid that is simply 40 ms off the anchor is a placement decision, not drift.
    stub.advance(1000);
    await step(1000);
    expect(stub.rebases).toEqual([]);
  });
});
