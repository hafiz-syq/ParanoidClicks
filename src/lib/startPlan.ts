// A guest must land on a grid point that is still in the future when the audio
// engine starts, otherwise alignStart() silently skips a whole step and every
// beat after it runs one step late. Snap forward with a fixed lead instead of
// trusting a lead computed before unlock() resolved.
export const MIN_LEAD_MS = 600;

export type StartPlan = { at: number; step: number };

export function planStart(
  now: number,
  anchorMs: number,
  bpm: number,
  subdivision: number,
  head?: { step?: number; at?: number },
): StartPlan {
  const stepMs = (60 / bpm / subdivision) * 1000;
  const hasHead = head?.step !== undefined && !!head.at;

  // No head (host, or guest before any push): start at the room anchor.
  if (!hasHead) return { at: anchorMs, step: 0 };
  const h = head as { step: number; at: number };

  // A snapshot from before the room start sits on a pre-start grid: anchor wins.
  if (h.at < anchorMs) return { at: anchorMs, step: 0 };

  // A snapshot is "fresh" only if it was pushed within the last couple of steps;
  // older ones are stale and their stepTimeMs can no longer be trusted.
  // A fresh snapshot that sits only a few ms past the room start is clock jitter
  // on beat 0: snapping it forward a whole step injects ~stepMs of latency.
  // Only applies to fresh snapshots; stale ones fall through to the anchor-based snap.
  if (h.step === 0 && h.at - anchorMs < stepMs && now - h.at < 2 * stepMs)
    return { at: anchorMs, step: 0 };

  // A stale snapshot (host pushed its boundary long ago) has an out-of-date
  // stepTimeMs: derive the current grid from the room anchor.
  const stale = now - h.at >= 2 * stepMs;
  if (stale && h.step === 0) {
    // Derive the current grid from the room anchor + elapsed time, landing on
    // the first boundary strictly after now (plus a small lead).
    let steps = Math.max(1, Math.floor((now - anchorMs) / stepMs) + 1);
    if (anchorMs + steps * stepMs - now < MIN_LEAD_MS) steps += 1;
    return { at: anchorMs + steps * stepMs, step: steps };
  }
  if (stale) {
    // A stale non-zero snapshot: advance from the last known head.
    const elapsed = Math.max(0, Math.floor((now - h.at) / stepMs));
    const currentStep = h.step + elapsed;
    const nextBoundary = h.at + (elapsed + 1) * stepMs;
    if (nextBoundary - now >= MIN_LEAD_MS) {
      return { at: nextBoundary, step: currentStep + 1 };
    }
    return { at: nextBoundary + stepMs, step: currentStep + 2 };
  }

  const steps = Math.max(0, Math.ceil((now + MIN_LEAD_MS - h.at) / stepMs));
  return { at: h.at + steps * stepMs, step: h.step + steps };
}