import { useState } from 'react';
import { makeRoomCode } from '../lib/roomTypes';

const sectionLabel =
  'border-b border-hairline px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.15em] text-muted';

export default function Landing() {
  const [code, setCode] = useState('');

  const initSession = () => {
    window.location.hash = `room=${makeRoomCode()}&role=host`;
  };

  const joinRoom = () => {
    const room = code.trim().toUpperCase();
    if (room.length >= 3) window.location.hash = `room=${room}`;
  };

  return (
    <div className="flex min-h-dvh flex-col bg-chassis">
      <header className="flex items-center justify-between border-b border-hairline px-5 py-4">
        <span className="text-[9px] font-semibold uppercase tracking-[0.15em] text-muted">
          ZERO-COST SYNC ENGINE
        </span>
        <span className="flex items-center gap-2 text-[9px] font-semibold uppercase tracking-[0.15em] text-lock">
          <span className="h-2 w-2 rounded-full bg-lock" />
          SYSTEM READY
        </span>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-7 px-5 py-8">
        <div>
          <h1 className="text-[42px] font-extrabold leading-[0.92] tracking-[-0.02em]">
            PARANOID
            <br />
            CLICKS<span className="text-fire">.</span>
          </h1>
          <p className="mt-4 max-w-xs text-xs leading-relaxed text-muted">
            MULTI-USER METRONOME. ONE MASTER CLOCK, EVERY DEVICE ON THE SAME MILLISECOND. NO APP
            INSTALL, NO SUBSCRIPTION.
          </p>
        </div>

        <div className="border border-hairline bg-module">
          <p className={sectionLabel}>01 // HOST</p>
          <button
            type="button"
            onClick={initSession}
            className="h-16 w-full bg-fire text-[11px] font-bold uppercase tracking-[0.2em] text-chassis active:translate-y-[1px]"
          >
            INIT SESSION
          </button>
        </div>

        <div className="border border-hairline bg-module">
          <p className={sectionLabel}>02 // GUEST</p>
          <div className="flex divide-x divide-hairline">
            <input
              value={code}
              onChange={(event) => setCode(event.target.value.toUpperCase())}
              onKeyDown={(event) => {
                if (event.key === 'Enter') joinRoom();
              }}
              maxLength={6}
              placeholder="ROOM CODE"
              className="h-16 min-w-0 flex-1 bg-well px-4 text-lg uppercase tracking-[0.3em] tabular-nums outline-none placeholder:text-[#3A3A40]"
            />
            <button
              type="button"
              onClick={joinRoom}
              className="h-16 w-24 text-[11px] font-bold uppercase tracking-[0.2em] text-ink active:translate-y-[1px] active:bg-well"
            >
              JOIN
            </button>
          </div>
        </div>
      </main>

      <footer className="border-t border-hairline px-5 py-3 text-[9px] uppercase tracking-[0.15em] text-muted">
        WEB AUDIO + WAKE LOCK // HEADPHONES RECOMMENDED
      </footer>
    </div>
  );
}
