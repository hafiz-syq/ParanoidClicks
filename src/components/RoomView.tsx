import { useEffect, useRef, useState } from 'react';
import { useEngine } from '../lib/useEngine';
import { useRoomSync } from '../lib/useRoomSync';
import { useWakeLock } from '../lib/useWakeLock';
import ControlDeck from './ControlDeck';
import LedMatrix from './LedMatrix';
import LocalTuner from './LocalTuner';
import RoomHeader from './RoomHeader';
import TransportBar from './TransportBar';
import UnlockOverlay from './UnlockOverlay';
type Props = { room: string; isHost: boolean };
export default function RoomView({ room, isHost }: Props) {
  const { engine, led, unlocked, engage } = useEngine();
  const { session, offset, locked, transport, linkLost, patch, start, stop, synchronize } = useRoomSync(room, isHost, () => ({ step: engine.currentStep, timeMs: Date.now() }));
  const wake = useWakeLock();
  const [strobe, setStrobe] = useState(false);
  const [flashOn, setFlashOn] = useState(false);
  const lastOffset = useRef(offset);
  const anchor = useRef('');
  useEffect(() => {
    engine.bpm = session.bpm;
    engine.beatsPerBar = session.beatsPerBar;
    engine.subdivision = session.subdivision;
    const key = `${session.step}:${session.stepTimeMs}`;
    if (isHost || !engine.running || session.step === undefined || !session.stepTimeMs || anchor.current === key) return;
    anchor.current = key;
    const ss = 60 / session.bpm / session.subdivision, al = session.stepTimeMs + offset;
    engine.alignStep((session.step ?? 0) + Math.max(0, Math.floor((Date.now() - al) / 1000 / ss)));
    }, [engine, session.bpm, session.beatsPerBar, session.subdivision, session.step, session.stepTimeMs, isHost, offset]);
  useEffect(() => {
    if (!session.playing) {
      engine.stop();
      return;
    }
    if (!unlocked && !isHost) return;
    let cancelled = false;
    const stepSec = 60 / session.bpm / session.subdivision;
    let startAtLocal = session.startAtHostMs + (isHost ? 0 : offset);
    let startStep = 0;
    if (!isHost && session.step !== undefined && session.stepTimeMs) {
      const al = session.stepTimeMs + offset, el = Date.now() - al;
      const es = Math.max(0, Math.floor(el / 1000 / stepSec)), ls = Math.ceil(0.2 / stepSec);
      startStep = (session.step ?? 0) + es + ls;
      startAtLocal = al + (es + ls) * stepSec * 1000;
    }
    void engine.unlock().then(() => {
      if (!cancelled) engine.start(startAtLocal, startStep);
    });
    return () => {
      cancelled = true;
      engine.stop();
    };
    }, [engine, session.playing, session.startAtHostMs, isHost, unlocked]);
  useEffect(() => {
    const prev = lastOffset.current;
    lastOffset.current = offset;
    if (prev !== offset && engine.running) engine.rebase(prev - offset);
  }, [engine, offset]);
  useEffect(() => {
    if (!flashOn || !led.downbeat) return;
    setStrobe(true);
    const id = window.setTimeout(() => setStrobe(false), 50);
    return () => window.clearTimeout(id);
  }, [led.seq, led.downbeat, flashOn]);
  return (
    <div className="relative flex h-dvh flex-col overflow-hidden bg-chassis">
      {strobe && <div className="pointer-events-none absolute inset-0 z-20 bg-fire opacity-20" />}
      <RoomHeader
        room={room}
        isHost={isHost}
        transport={transport}
        locked={locked}
        offset={offset}
        linkLost={linkLost}
        dbError={transport === 'DB ERROR'}
        localOnly={transport === 'LOCAL BUS'}
      />
      <main className="flex min-h-0 flex-1 flex-col">
        <div className="border-b border-hairline bg-chassis px-4 py-4">
          <LedMatrix beats={session.beatsPerBar} active={led.beat} downbeat={led.downbeat} />
        </div>
        <ControlDeck
          bpm={session.bpm}
          beatsPerBar={session.beatsPerBar}
          subdivision={session.subdivision}
          editable={isHost}
          onChange={patch}
        />
        <LocalTuner
          engine={engine}
          isHost={isHost}
          locked={locked}
          wake={wake.active}
          onToggleWake={wake.toggle}
          onResync={() => void synchronize()}
        />
      </main>
      <TransportBar
        playing={session.playing}
        disabled={!isHost}
        onToggle={session.playing ? stop : start}
      />
      <div className="flex shrink-0 items-center justify-between border-t border-hairline px-4 py-2">
        <button
          type="button"
          onClick={() => setFlashOn((next) => !next)}
          className="text-[9px] font-semibold uppercase tracking-[0.15em] text-muted active:translate-y-[1px]"
        >
          <span className={flashOn ? 'text-fire' : ''}>VISUAL FLASH {flashOn ? 'ON' : 'OFF'}</span>
        </button>
        <a href="#" className="text-[9px] font-semibold uppercase tracking-[0.15em] text-muted active:translate-y-[1px]">
          LEAVE ROOM
        </a>
      </div>
      {!unlocked && !isHost && <UnlockOverlay room={room} onEngage={engage} />}
    </div>
  );
}
