import { useCallback, useEffect, useRef, useState } from 'react';

export function useWakeLock() {
  const [active, setActive] = useState(false);
  const lock = useRef<WakeLockSentinel | null>(null);

  const request = useCallback(async () => {
    if (!('wakeLock' in navigator)) return;
    try {
      const sentinel = await navigator.wakeLock.request('screen');
      sentinel.addEventListener('release', () => {
        lock.current = null;
        setActive(false);
      });
      lock.current = sentinel;
      setActive(true);
    } catch {
      setActive(false);
    }
  }, []);

  const release = useCallback(async () => {
    await lock.current?.release();
    lock.current = null;
    setActive(false);
  }, []);

  const toggle = useCallback(() => {
    void (active ? release() : request());
  }, [active, release, request]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && active && !lock.current) void request();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [active, request]);

  useEffect(
    () => () => {
      void lock.current?.release();
    },
    [],
  );

  return { active, toggle };
}
