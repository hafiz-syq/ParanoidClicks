import { useCallback, useEffect, useRef, useState } from 'react';
import { calculateMedianOffset } from './clockSync';
import { openLink, type Link } from './realtime';
import { DEFAULT_SESSION, type Session } from './roomTypes';

const POLL_MS = 400;
const LEAD_MS = 900;
const SAMPLE_WINDOW = 5;
const LOCAL_HEARTBEAT_MS = 2000;

export function useRoomSync(room: string, isHost: boolean, getAnchor?: () => { step: number; timeMs: number }) {
  const [session, setSession] = useState<Session>(DEFAULT_SESSION);
  const [offset, setOffset] = useState(0);
  const [locked, setLocked] = useState(isHost);
  const [transport, setTransport] = useState('LINKING');
  const [linkLost, setLinkLost] = useState(false);
  const failures = useRef(0);
  const link = useRef<Link | null>(null);
  const version = useRef(0);
  const samples = useRef<number[]>([]);
  const latest = useRef(session);
  latest.current = session;

  useEffect(() => {
    let cancelled = false;
    void openLink(room).then((opened) => {
      if (cancelled) {
        opened.close();
        return;
      }
      link.current = opened;
      setTransport(opened.transport);
      failures.current = 0; setLinkLost(false);
    });
    return () => {
      cancelled = true;
      link.current?.close();
      link.current = null;
      version.current = 0;
      samples.current = [];
    };
  }, [room]);
  const pollOnce = useCallback(async () => {
    try {
      const wire = await link.current?.pull(version.current);
      if (!wire) return;
      samples.current = [...samples.current, wire.sample].slice(-SAMPLE_WINDOW);
      setOffset(calculateMedianOffset(samples.current));
      setLocked(true);
      failures.current = 0; setLinkLost(false);
      if (wire.session && wire.version !== version.current) {
        version.current = wire.version;
        setSession(wire.session);
      }
    } catch {
      if (link.current?.transport !== 'LOCAL BUS') {
        failures.current += 1;
        if (failures.current >= 3) {
          setLinkLost(true);
          setLocked(false);
        }
      }
    }
  }, []);
  useEffect(() => {
    if (isHost || transport === 'LINKING') return;
    let cancelled = false;
    const tick = () => {
      if (cancelled || document.hidden) return;
      void pollOnce().catch(() => undefined);
    };
    tick();
    const timer = window.setInterval(tick, POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [isHost, transport, pollOnce]);

  useEffect(() => {
    if (!isHost || transport === 'LINKING') return;
    const anchor = getAnchor?.() ?? { step: 0, timeMs: Date.now() };
    const payload = { ...session, step: anchor.step, stepTimeMs: anchor.timeMs };
    void (async () => {
      try {
        const ok = await link.current?.push(payload);
        if (ok === false) throw new Error('push failed');
        failures.current = 0; setLinkLost(false);
      } catch {
        if (transport !== 'LOCAL BUS') {
          failures.current += 1;
          if (failures.current >= 3) setLinkLost(true);
        }
      }
    })();
  }, [isHost, session, transport, getAnchor]);

  useEffect(() => {
    if (!isHost || transport !== 'LOCAL BUS') return;
    const timer = window.setInterval(() => {
      void link.current?.push(latest.current).catch(() => undefined);
    }, LOCAL_HEARTBEAT_MS);
    return () => window.clearInterval(timer);
  }, [isHost, transport]);

  const patch = useCallback(
    (next: Partial<Session>) => {
      if (!isHost) return;
      setSession((prev) => ({ ...prev, ...next }));
    },
    [isHost],
  );

  const start = useCallback(() => patch({ playing: true, startAtHostMs: Date.now() + LEAD_MS }), [patch]);
  const stop = useCallback(() => patch({ playing: false }), [patch]);
  const synchronize = useCallback(() => pollOnce().catch(() => undefined), [pollOnce]);

  return { session, offset, locked, transport, linkLost, patch, start, stop, synchronize };
}
