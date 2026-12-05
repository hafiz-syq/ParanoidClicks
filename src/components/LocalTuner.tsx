import { useState } from 'react';
import type { PrecisionMetronome, SoundPreset } from '../lib/audioEngine';

const PRESETS: SoundPreset[] = ['wood', 'beep', 'cowbell'];
const label = 'text-[10px] font-semibold uppercase tracking-[0.15em] text-muted';
const value = 'text-[11px] font-semibold tabular-nums text-ink';
const smallBtn =
  'h-11 border border-hairline text-[10px] font-semibold uppercase tracking-[0.15em] active:translate-y-[1px]';

type Props = {
  engine: PrecisionMetronome;
  isHost: boolean;
  locked: boolean;
  wake: boolean;
  drift: number | null;
  onToggleWake: () => void;
  onResync: () => void;
};

export default function LocalTuner({ engine, isHost, locked, wake, drift, onToggleWake, onResync }: Props) {
  const [volume, setVolume] = useState(engine.volume);
  const [preset, setPreset] = useState<SoundPreset>(engine.preset);
  const [latency, setLatency] = useState(engine.latencyOffsetMs);

  const changeVolume = (next: number) => {
    engine.volume = next;
    setVolume(next);
  };

  const changePreset = (next: SoundPreset) => {
    engine.preset = next;
    setPreset(next);
  };

  const changeLatency = (next: number) => {
    engine.latencyOffsetMs = next;
    setLatency(next);
  };

  return (
    <section className="flex min-h-0 flex-1 flex-col justify-evenly bg-module">
      <div className="border-b border-hairline px-4 py-3">
        <div className="flex items-center justify-between">
          <span className={label}>OUTPUT // VOLUME</span>
          <span className={value}>{Math.round(volume * 100)}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={volume}
          onChange={(event) => changeVolume(Number(event.target.value))}
          className="mt-3 w-full accent-fire"
        />
        <div className="mt-3 grid grid-cols-3 divide-x divide-hairline border border-hairline">
          {PRESETS.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => changePreset(name)}
              className={`${smallBtn} ${preset === name ? 'bg-well text-fire' : 'text-muted'}`}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="px-4 py-3">
        <div className="flex items-center justify-between">
          <span className={label}>HW OFFSET // MS</span>
          <span className={value}>{latency > 0 ? `+${latency}` : latency}</span>
        </div>
        <input
          type="range"
          min={-200}
          max={200}
          step={5}
          value={latency}
          onChange={(event) => changeLatency(Number(event.target.value))}
          className="mt-3 w-full accent-fire"
        />
        <div className="mt-3 flex items-center justify-between border-t border-hairline pt-3">
          <span className={label}>SYNC DRIFT // MS</span>
          <span
            className={`${value} ${isHost || drift === null ? 'text-muted' : Math.abs(drift) >= 50 ? 'text-fire' : 'text-lock'}`}
          >
            {isHost ? 'MASTER' : drift === null ? '—' : `${drift > 0 ? '+' : ''}${drift}`}
          </span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onToggleWake}
            className={`${smallBtn} ${wake ? 'text-lock' : 'text-muted'}`}
          >
            {wake ? 'WAKE LOCK ON' : 'WAKE LOCK OFF'}
          </button>
          <button
            type="button"
            onClick={onResync}
            disabled={isHost}
            className={`${smallBtn} text-muted disabled:opacity-40`}
          >
            {isHost ? 'MASTER CLOCK' : locked ? 'RESYNC CLOCK' : 'SYNCING...'}
          </button>
        </div>
      </div>
    </section>
  );
}
