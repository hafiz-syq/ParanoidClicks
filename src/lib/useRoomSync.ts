import { useCallback, useEffect, useRef, useState } from 'react';
import { calculateMedianOffset } from './clockSync';
import { roomEditKey } from './editKey';
import { openLink, type Link } from './realtime';
import { DEFAULT_SESSION, type Session } from './roomTypes';
import { useRoomPolling } from './useRoomPolling';

const LEAD_MS = 1800;
const PUSH_DEBOUNCE_MS = 600;
const SAMPLE_WINDOW = 9;
const LOCAL_HEARTBEAT_MS = 2000;

export function useRoomSync(room: string, isHost: boolean, getAnchor?: () => { step: number; timeMs: number }) {
  const [session, setSession] = useState<Session>(DEFAULT_SESSION);
  const [offset, setOffset] = useState(0);
  const [locked, setLocked] = useState(isHost);
  const [transport, setTransport] = useState('LINKING');
  const [keyLost, setKeyLost] = useState(false);
    const [linkLost, setLinkLost] = useState(false);
  const failures = useRef(0);
  const link = useRef<Link | null>(null);
  const version = useRef(0);
  const samples = useRef<number[]>([]);
  const skew = useRef(0);
  const latest = useRef(session);
  latest.current = session;
  const sentPlaying = useRef(session.playing);
  const getAnchorNow = useRef(getAnchor);
  getAnchorNow.current = getAnchor;

  useEffect(() => {
    let cancelled = false;
    const attach = (opened: Link) => {
      if (cancelled) { opened.close(); return; }
      link.current?.close();
      link.current = opened;
      setTransport(opened.transport);
      failures.current = 0; setLinkLost(false);
    };
    const open = () => {
      void openLink(room, isHost ? roomEditKey(room) : undefined, isHost).then((opened) => {
        attach(opened);
        if (!cancelled && opened.transport === 'DB ERROR') window.setTimeout(open, 3000);
      });
    };
    open();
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
      const next = calculateMedianOffset(samples.current);
      skew.current = next;
      setOffset(next);
      setLocked(true);
      failures.current = 0; setLinkLost(false);
      if (wire.session && wire.version !== version.current) {
        version.current = wire.version;
        setSession(wire.session);
      }
    } catch {
      if (link.current?.transport === 'LOCAL BUS') return;
      // The host is the writer: a failed skew-poll must not drop its lock.
      if (isHost) return;
      failures.current += 1;
      if (failures.current >= 3) { setLinkLost(true); setLocked(false); }
    }
  }, []);
  useRoomPolling({ enabled: !isHost && transport !== 'LINKING', poll: pollOnce, active: session.playing });
  useEffect(() => {
    if (!isHost || transport === 'LINKING') return;
    const urgent = latest.current.playing !== sentPlaying.current;
    sentPlaying.current = latest.current.playing;
    const timer = window.setTimeout(() => {
      const anchor = getAnchorNow.current?.() ?? { step: 0, timeMs: Date.now() };
      void (async () => {
        try {
          const ok = await link.current?.push({ ...latest.current, step: anchor.step, stepTimeMs: anchor.timeMs });
          if (ok === false) throw new Error('push failed');
          failures.current = 0; setLinkLost(false);
        } catch (err) {
          if (err instanceof Error && err.message === 'edit-key-rejected') {
            setKeyLost(true);
            return;
          }
          if (transport === 'LOCAL BUS') return;
          failures.current += 1;
          if (failures.current >= 3) setLinkLost(true);
        }
      })();
    }, urgent ? 0 : PUSH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [isHost, session, transport]);
  useEffect(() => {
    if (!isHost || transport !== 'LOCAL BUS') return;
    const timer = window.setInterval(
      () => void link.current?.push(latest.current).catch(() => undefined),
      LOCAL_HEARTBEAT_MS,
    );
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



  return { session, offset, locked, transport, linkLost, keyLost, patch, start, stop, synchronize };
}
