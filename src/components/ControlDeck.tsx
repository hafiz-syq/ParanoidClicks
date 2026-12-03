import { useRef } from 'react';
import { clampBpm, type Session } from '../lib/roomTypes';
import { bpmFromTaps } from '../lib/tapTempo';

type Props = {
  bpm: number;
  beatsPerBar: number;
  subdivision: number;
  editable: boolean;
  onChange: (patch: Partial<Session>) => void;
};

const SIGS = [
  { label: '4/4', beats: 4, sub: 1 },
  { label: '3/4', beats: 3, sub: 1 },
  { label: '6/8', beats: 6, sub: 2 },
];

const label = 'text-[10px] font-semibold uppercase tracking-[0.15em] text-muted';

export default function ControlDeck({ bpm, beatsPerBar, subdivision, editable, onChange }: Props) {
  const taps = useRef<number[]>([]);

  const nudge = (delta: number) => onChange({ bpm: clampBpm(bpm + delta) });

  const tap = () => {
    const now = Date.now();
    taps.current = [...taps.current.filter((time) => now - time < 2500), now].slice(-6);
    const next = bpmFromTaps(taps.current);
    if (next) onChange({ bpm: next });
  };

  return (
    <section className="border-b border-hairline bg-module">
      <div className="flex items-center justify-between border-b border-hairline px-4 py-2">
        <span className={label}>TEMPO // BPM</span>
        <span className={label}>{subdivision === 2 ? 'EIGHTH SUBDIV' : 'QUARTER SUBDIV'}</span>
      </div>
      <div className="flex items-stretch divide-x divide-hairline">
        <button
          type="button"
          disabled={!editable}
          onClick={() => nudge(-1)}
          className="w-[72px] text-2xl text-ink active:translate-y-[1px] active:bg-well disabled:text-muted disabled:opacity-50"
        >
          −
        </button>
        <div className="flex flex-1 flex-col items-center justify-center bg-well py-3">
          <span className="text-[56px] font-bold leading-none tabular-nums sm:text-[64px]">
            {bpm}
          </span>
          <span className="mt-1 text-[9px] uppercase tracking-[0.15em] text-muted">
            BEATS PER MINUTE
          </span>
        </div>
        <button
          type="button"
          disabled={!editable}
          onClick={() => nudge(1)}
          className="w-[72px] text-2xl text-ink active:translate-y-[1px] active:bg-well disabled:text-muted disabled:opacity-50"
        >
          +
        </button>
      </div>
      <div className="grid grid-cols-4 divide-x divide-hairline border-t border-hairline">
        <button
          type="button"
          disabled={!editable}
          onClick={tap}
          className="h-14 text-[11px] font-semibold uppercase tracking-[0.15em] text-fire active:translate-y-[1px] active:bg-well disabled:opacity-50"
        >
          TAP
        </button>
        {SIGS.map((sig) => {
          const on = beatsPerBar === sig.beats && subdivision === sig.sub;
          return (
            <button
              key={sig.label}
              type="button"
              disabled={!editable}
              onClick={() => onChange({ beatsPerBar: sig.beats, subdivision: sig.sub })}
              className={`relative h-14 text-[11px] font-semibold uppercase tracking-[0.15em] active:translate-y-[1px] ${
                on ? 'bg-well text-fire' : 'text-muted'
              } disabled:opacity-50`}
            >
              {sig.label}
              {on && <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-fire" />}
            </button>
          );
        })}
      </div>
    </section>
  );
}
