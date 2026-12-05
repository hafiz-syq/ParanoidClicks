import { useEffect, useRef } from 'react';
import type { PrecisionMetronome } from './audioEngine';
import { probePoint } from './probe';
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
    const requested = Date.now();
    void engine.unlock().then(() => {
      if (cancelled) return;
      const now = Date.now();
      const { session: live, offset: liveOffset } = latest.current;
      const anchorMs = live.startAtHostMs + (isHost ? 0 : liveOffset);
      const head = isHost || !live.stepTimeMs
        ? undefined
        : { step: live.step, at: live.stepTimeMs + liveOffset };
      const plan = planStart(now, anchorMs, live.bpm, live.subdivision, head);
      probePoint('start', {
        role: isHost ? 1 : 0,
        lead: plan.at - now,
        index: plan.step,
        grid: plan.at,
        stepMs: (60 / live.bpm / live.subdivision) * 1000,
        head: head?.at ? now - head.at : 0,
        unlock: now - requested,
        anchorAge: now - anchorMs,
        // startAtLocal is the room anchor in this device's wall clock.
        startAtLocal: anchorMs - now,
        // nextStepTime is the grid boundary the engine will be told to start on.
        nextStepTime: plan.at - now,
                  offset: liveOffset,
          startAtHostMs: live.startAtHostMs,
        });
      const run = engine.start(plan.at, plan.step);
      const post = engine.gridNow();
      probePoint('postStart', {
        role: isHost ? 1 : 0,
        step: post ? post.step : engine.currentStep,
        nextTime: post ? post.timeMs : run.next,
        nextTimeMinusNow: (post ? post.timeMs : run.next) - Date.now(),
        engineClockMs: Math.round((engine.clockNow() ?? 0) * 1000),
        missed: run.missed,
        // alignStart result as executed: missed steps and the wall lead it kept.
        alignMissed: run.missed,
        alignOffsetMs: run.next - Date.now(),
        startAtLocal: anchorMs - now,
        nextStepTime: plan.at - now,
      });
      probePoint('grid', { role: isHost ? 1 : 0, next: run.next - Date.now(), missed: run.missed, step: engine.currentStep });
    });
    return () => {
      // Only the live start is allowed to run; stopping here would kill an engine
      // that unlocked after the session changed.
      cancelled = true;
      engine.stop();
    };
  }, [engine, session.playing, session.startAtHostMs, isHost, unlocked]);
}
