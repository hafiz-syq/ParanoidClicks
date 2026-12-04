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
  activityKey?: string;
};

export function useRoomPolling({ enabled, poll, active = false, activityKey = '' }: Options) {
  const lastActive = useRef(Date.now());
  const activeRef = useRef(active);
  activeRef.current = active;
  const wake = useRef<() => void>(() => undefined);
  const mounted = useRef(false);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let timer = 0;
    const startedAt = Date.now();
    const cadence = () => {
      if (document.hidden) return HIDDEN_MS;
      if (activeRef.current) return ACTIVE_MS;
      if (Date.now() - startedAt < WARMUP_WINDOW_MS) return WARMUP_MS;
      // Capped at 3 s: an idle guest must never wait longer than that to see the
      // host press START, which matters more than the last few queries per hour.
      return Date.now() - lastActive.current >= IDLE_AFTER_MS ? IDLE_MS : ACTIVE_MS;
    };
    const tick = () => {
      if (cancelled) return;
      if (activeRef.current) lastActive.current = Date.now();
      void poll().catch(() => undefined);
      timer = window.setTimeout(tick, cadence());
    };
    const onVisible = () => { if (!document.hidden) void poll().catch(() => undefined); };
    document.addEventListener('visibilitychange', onVisible);
    wake.current = () => { window.clearTimeout(timer); if (!cancelled) tick(); };
    tick();
    return () => { cancelled = true; window.clearTimeout(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, [enabled, poll]);

  useEffect(() => {
    lastActive.current = Date.now();
    if (!mounted.current) { mounted.current = true; return; }
    if (enabledRef.current) wake.current();
  }, [activityKey]);
}
