import { describe, expect, it } from 'vitest';
import { MIN_LEAD_MS, planStart } from '../src/lib/startPlan';

const BPM = 129;
const STEP_MS = (60 / BPM) * 1000;

describe('planStart', () => {
  it('starts a host straight at the room anchor with step 0', () => {
    expect(planStart(1_000, 2_800, BPM, 1)).toEqual({ at: 2_800, step: 0 });
  });

  it('ignores a head snapshot older than the room start', () => {
    // The host pushed step 0 before pressing START, so that grid phase does not
    // line up with the start anchor.
    expect(planStart(2_000, 2_800, BPM, 1, { step: 0, at: 1_000 })).toEqual({ at: 2_800, step: 0 });
  });

  it('ignores a fresh head snapshot only a few ms past the anchor (clock jitter)', () => {
    // head.at is 4 ms after anchorMs and received within one step: clock jitter
    // on beat 0, so the anchor wins.
    const stepMs = (60 / BPM) * 1000;
    expect(planStart(4_004, 4_000, BPM, 1, { step: 0, at: 4_000 + 4 })).toEqual({ at: 4_000, step: 0 });
    expect(4).toBeLessThan(stepMs);
  });

  it('snaps a stale beat-0 snapshot forward by elapsed time instead of using the anchor', () => {
    // Received long after it was pushed: derive the grid from the anchor.
    const stepMs = (60 / BPM) * 1000;
    const plan = planStart(8_000, 4_000, BPM, 1, { step: 0, at: 4_004 });
    expect(plan.at).toBeGreaterThanOrEqual(8_000 + 600);
    expect(plan.step).toBeGreaterThan(0);
    expect(Math.abs(plan.at - 4_000 - plan.step * stepMs)).toBeLessThan(1e-6);
  });

  it('snaps forward onto the head grid with at least the minimum audio lead', () => {
    const head = { step: 7, at: 5_000 };
    const now = 5_290;
    const plan = planStart(now, 4_000, BPM, 1, head);
    expect(plan.at).toBeGreaterThanOrEqual(now + MIN_LEAD_MS);
    expect(plan.at - now).toBeLessThan(now + MIN_LEAD_MS + STEP_MS - now);
    const steps = Math.round((plan.at - head.at) / STEP_MS);
    expect(Math.abs(plan.at - head.at - steps * STEP_MS)).toBeLessThan(1e-6);
    expect(plan.step).toBe(7 + steps);
  });

  it('advances the beat index by exactly the steps it skipped', () => {
    const head = { step: 12, at: 5_000 };
    const plan = planStart(9_000, 4_000, BPM, 1, head);
    expect(plan.step).toBe(12 + Math.round((plan.at - head.at) / STEP_MS));
    expect(plan.at).toBeGreaterThanOrEqual(9_000 + MIN_LEAD_MS);
  });
});
