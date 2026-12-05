import { useEffect, useRef, useState } from 'react';
import { PrecisionMetronome } from './audioEngine';
import { probeOn, probePoint } from './probe';

type Led = { beat: number; downbeat: boolean; seq: number };

export function useEngine(isHost = false) {
  const ref = useRef<PrecisionMetronome | null>(null);
  if (!ref.current) ref.current = new PrecisionMetronome();
  const engine = ref.current;
  const [led, setLed] = useState<Led>({ beat: -1, downbeat: false, seq: 0 });
  const [unlocked, setUnlocked] = useState(false);

  useEffect(() => {
    let frame = 0;
    const loop = () => {
      const hit = engine.drainVisual();
      if (hit) setLed((prev) => ({ beat: hit.beat, downbeat: hit.downbeat, seq: prev.seq + 1 }));
      else if (!engine.running) {
        setLed((prev) => (prev.beat === -1 ? prev : { ...prev, beat: -1, downbeat: false }));
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [engine]);

  useEffect(() => {
    if (!probeOn()) return;
    const id = window.setInterval(() => {
      const grid = engine.gridNow();
      const stepMs = (60 / engine.bpm / engine.subdivision) * 1000;
      probePoint('tick', { role: isHost ? 1 : 0, ahead: grid ? grid.timeMs + stepMs - Date.now() : -1, boundary: grid ? grid.timeMs : 0, step: engine.currentStep, running: engine.running ? 1 : 0, wall: Date.now(), audio: Math.round((engine.clockNow() ?? 0) * 1000) });
    }, 1000);
    return () => window.clearInterval(id);
  }, [engine, isHost]);

  const engage = () => {
    void engine.unlock();
    setUnlocked(true);
  };

  return { engine, led, unlocked, engage };
}
