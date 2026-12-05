import { useEffect, useRef, useState } from 'react';
import type { PrecisionMetronome } from './audioEngine';

const SAMPLE_MS = 500;
const WINDOW = 4;

// Phase of this device's click grid against the room anchor, in ms: positive
// means the beat lands later than the anchor grid says, negative means early.
// Read from the engine's scheduled boundary, so it is the audible phase rather
// than the clock estimate that feeds it, and median-filtered so a single poll
// that moves the anchor does not make the number jump.
export function useDrift(engine: PrecisionMetronome, anchorMs: number, active: boolean) {
  const [drift, setDrift] = useState<number | null>(null);
  const recent = useRef<number[]>([]);
  useEffect(() => {
    recent.current = [];
    if (!active || !anchorMs) {
      setDrift(null);
      return;
    }
    const read = () => {
      const grid = engine.gridNow();
      if (!grid) return;
      const stepMs = (60 / engine.bpm / engine.subdivision) * 1000;
      const next = grid.timeMs - (anchorMs + grid.step * stepMs);
      recent.current = [...recent.current, next].slice(-WINDOW);
      const sorted = [...recent.current].sort((a, b) => a - b);
      const value = Math.round(sorted[Math.floor((sorted.length - 1) / 2)]);
      setDrift((prev) => (prev === value ? prev : value));
    };
    read();
    const id = window.setInterval(read, SAMPLE_MS);
    return () => window.clearInterval(id);
  }, [engine, anchorMs, active]);
  return drift;
}
