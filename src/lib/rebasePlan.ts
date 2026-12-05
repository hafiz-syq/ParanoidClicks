// A device audio clock that runs a hair fast or slow versus the wall clock makes
// the beats slide a few ms every second; no offset estimate can see it because
// both clients still agree on the server clock. This is the correction size for
// that measured slide, small enough that each nudge is inaudible.
export const DRIFT_STEP_MS = 10;

export function governorShift(drift: number) {
  if (Math.abs(drift) < DRIFT_STEP_MS) return 0;
  // Cap each nudge so a sudden clock jump cannot inject a whole step at once;
  // sustained drift is corrected over several seconds instead.
  const capped = Math.max(-50, Math.min(50, -drift));
  return capped;
}