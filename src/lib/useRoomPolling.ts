import { useEffect, useRef } from 'react';

const WARMUP_MS = 200;
const WARMUP_WINDOW_MS = 5000;
const ACTIVE_MS = 1000;
const IDLE_MS = 3000;
const IDLE_AFTER_MS = 30000;
const HIDDEN_MS = 1500;

type Options = {
  enabled: boolean;
  poll: () => Promise<void>;
  active?: boolean;
};

export function useRoomPolling({ enabled, poll, active = false }: Options) {
  // `active` is read from the tick instead of being a dependency, so toggling
  // the transport does not restart the loop and re-run the 200 ms join burst.
  const state = useRef({ active, quietSince: Date.now() });
  state.current.active = active;

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let timer = 0;
    const startedAt = Date.now();
    // Capped at 3 s: an idle guest must never wait longer than that to see the
    // host press START, which matters more than the last few queries per hour.
    const cadence = () => {
      if (document.hidden) return HIDDEN_MS;
      if (state.current.active) return ACTIVE_MS;
      if (Date.now() - startedAt < WARMUP_WINDOW_MS) return WARMUP_MS;
      return Date.now() - state.current.quietSince >= IDLE_AFTER_MS ? IDLE_MS : ACTIVE_MS;
    };
    const tick = () => {
      if (cancelled) return;
      if (state.current.active) state.current.quietSince = Date.now();
      void poll().catch(() => undefined);
      timer = window.setTimeout(tick, cadence());
    };
    const onVisible = () => { if (!document.hidden) void poll().catch(() => undefined); };
    document.addEventListener('visibilitychange', onVisible);
    tick();
    return () => { cancelled = true; window.clearTimeout(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, [enabled, poll]);
}
