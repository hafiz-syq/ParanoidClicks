import { useEffect, useRef } from 'react';
import type { PrecisionMetronome } from './audioEngine';
import type { Session } from './roomTypes';
import { planStart } from './startPlan';

// The plan is built after unlock() resolves, from the session and offset that are
// current at that moment. On mobile the resume can take hundreds of ms while the
// offset keeps updating, so an anchor captured when the effect ran (or before
// unlock) would start the grid on a stale number: measured as residual that grows
// for as long as the stale offset error stays in place.
export function useStartPlan(
  engine: PrecisionMetronome,
  session: Session,
  offset: number,
  isHost: boolean,
  unlocked: boolean,
) {
  const latest = useRef({ session, offset });
  latest.current = { session, offset };
  const lastHandled = useRef<{ playing: boolean; startAtHostMs: number } | null>(null);

  useEffect(() => {
    if (!session.playing) {
      lastHandled.current = { playing: false, startAtHostMs: session.startAtHostMs };
      engine.stop();
      return;
    }
    // Heartbeat pushes nudge startAtHostMs by a few ms as the host refines its
    // clock skew; restarting the engine on every nudge caused repeated starts.
    // Only (re)start when playback begins or the anchor moves substantially.
    const prev = lastHandled.current;
    if (prev?.playing && Math.abs(prev.startAtHostMs - session.startAtHostMs) < 200) {
      return;
    }
    lastHandled.current = { playing: true, startAtHostMs: session.startAtHostMs };
    if (!unlocked && !isHost) return;
    let cancelled = false;
    void engine.unlock().then(() => {
      if (cancelled) return;
      const now = Date.now();
      const { session: live, offset: liveOffset } = latest.current;
      const anchorMs = live.startAtHostMs + (isHost ? 0 : liveOffset);
      const head = isHost || !live.stepTimeMs
        ? undefined
        : { step: live.step, at: live.stepTimeMs + liveOffset };
      const plan = planStart(now, anchorMs, live.bpm, live.subdivision, head);
      engine.start(plan.at, plan.step);
    });
    return () => {
      // Only the live start is allowed to run; stopping here would kill an engine
      // that unlocked after the session changed. Do not stop() on every re-run —
      // playback stops only via the !session.playing branch above.
      cancelled = true;
    };
  }, [engine, session.playing, session.startAtHostMs, isHost, unlocked]);
}
