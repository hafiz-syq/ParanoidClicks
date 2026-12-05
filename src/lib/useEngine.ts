import { useEffect, useRef, useState } from 'react';
import { PrecisionMetronome } from './audioEngine';

type Led = { beat: number; downbeat: boolean; seq: number };

export function useEngine(_isHost = false) {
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


  const engage = () => {
    void engine.unlock();
    setUnlocked(true);
  };

  return { engine, led, unlocked, engage };
}
