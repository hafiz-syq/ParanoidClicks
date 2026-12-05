import { describe, expect, it } from 'vitest';
import { DRIFT_STEP_MS, governorShift } from '../src/lib/rebasePlan';

describe('governorShift', () => {
  it('ignores drift below the step threshold', () => {
    expect(governorShift(0)).toBe(0);
    expect(governorShift(5)).toBe(0);
    expect(governorShift(-5)).toBe(0);
    expect(governorShift(DRIFT_STEP_MS - 1)).toBe(0);
  });

  it('corrects drift at or above the threshold', () => {
    expect(governorShift(DRIFT_STEP_MS)).toBe(-DRIFT_STEP_MS);
    expect(governorShift(-DRIFT_STEP_MS)).toBe(DRIFT_STEP_MS);
  });

  it('caps each nudge at 50 ms', () => {
    expect(governorShift(1000)).toBe(-50);
    expect(governorShift(-1000)).toBe(50);
  });
});