import { expect, it } from 'vitest';
import { alignStart, catchUp } from '../src/lib/audioEngine';

it('starts immediately when the first beat is still ahead', () => {
  expect(alignStart(1500, 0.5)).toEqual({ missed: 0, offset: 1.5 });
});

it('lands on the next step boundary when the anchor is already past', () => {
  const stepSec = 0.5;
  const late = alignStart(-5000, stepSec);
  expect(late.missed).toBe(10);
  expect(late.offset).toBeCloseTo(0, 5);

  const slight = alignStart(-100, stepSec);
  // Sub-half-step lateness starts now instead of injecting a whole step.
  expect(slight.missed).toBe(0);
  expect(slight.offset).toBe(0);
});

it('never returns an offset of a whole step worth of wait', () => {
  for (const leadMs of [-4200, -1900, -600]) {
    const { missed, offset } = alignStart(leadMs, 0.484);
    expect(offset).toBeGreaterThanOrEqual(0);
    expect(offset).toBeLessThan(0.484);
    expect(missed).toBeGreaterThan(0);
  }
  // A tiny negative lead no longer injects a step.
  expect(alignStart(-120, 0.484)).toEqual({ missed: 0, offset: 0 });
});

it('ignores jitter smaller than half a step', () => {
  const stepSec = 0.448;
  for (const lateSec of [0, 0.1, stepSec * 0.5]) {
    expect(catchUp(lateSec, stepSec)).toBe(0);
  }
});

it('snaps back onto the grid after a stall instead of drifting', () => {
  const stepSec = 0.448;
  for (const lateSec of [stepSec * 1.2, stepSec * 2.6, stepSec * 7.1]) {
    const steps = catchUp(lateSec, stepSec);
    expect(-lateSec + steps * stepSec).toBeGreaterThanOrEqual(0);
    expect(-lateSec + steps * stepSec).toBeLessThan(stepSec);
  }
});

it('advances the counter by the same number of steps the grid moved', () => {
  const stepSec = 0.448;
  expect(catchUp(stepSec * 3.4, stepSec)).toBe(4);
});
