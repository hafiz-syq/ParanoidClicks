import { useEffect, useRef } from 'react';
import type { PrecisionMetronome } from './audioEngine';
import { probePoint } from './probe';
import { governorShift } from './rebasePlan';

const DRIFT_SAMPLE_MS = 1000;
const DRIFT_WINDOW = 3;
// Beyond this the grid did not slide, it was rebuilt (restart, big offset
// correction), so the origin is re-anchored instead of chasing a phantom drift.
const MAX_DRIFT_MS = 10000;

// The engine is held to the grid it actually started on, in small steps, so a
// device audio clock running fast or slow cannot slide the beats a few ms per
// second for the whole session.
export function useRebase(engine: PrecisionMetronome, _offset: number, active: boolean) {
  const origin = useRef<{ time: number; step: number } | null>(null);
  const history = useRef<number[]>([]);

  useEffect(() => {
    if (!active) {
      origin.current = null;
      history.current = [];
    }
  }, [active]);

  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => {
      const grid = engine.gridNow();
      if (!grid) return;
      const stepMs = (60 / engine.bpm / engine.subdivision) * 1000;
      origin.current ??= { time: grid.timeMs, step: grid.step };
      const drift = grid.timeMs - (origin.current.time + (grid.step - origin.current.step) * stepMs);
      const reset = Math.abs(drift) > MAX_DRIFT_MS;
      if (reset) {
        origin.current = { time: grid.timeMs, step: grid.step };
        history.current = [];
      }
      history.current = [...history.current, drift].slice(-DRIFT_WINDOW);
      const sorted = [...history.current].sort((a, b) => a - b);
      const settled = sorted[Math.floor((sorted.length - 1) / 2)];
      const shift = reset ? 0 : governorShift(settled);
      probePoint('drift', { drift, settled, shift, reset: reset ? 1 : 0, step: grid.step, grid: grid.timeMs, wall: Date.now() });
      if (shift) engine.rebase(shift);
    }, DRIFT_SAMPLE_MS);
    return () => window.clearInterval(id);
  }, [engine, active]);
}