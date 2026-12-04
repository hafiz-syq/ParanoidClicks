import type { Session } from './roomTypes';

export type Wire = { version: number; session: Session | null; serverNow: number };

export type Pull = { version: number; session: Session | null; sample: number };

export type Link = {
  pull: (since: number) => Promise<Pull | null>;
  push: (session: Session) => Promise<boolean>;
  transport: string;
  close: () => void;
};

const endpoint = (room: string) => `/api/room?room=${encodeURIComponent(room)}`;

const openHttp = (room: string, initialSkew: number): Link => {
  // The stored anchor is server epoch: the host converts its own clock on push,
  // the guest adds its receipt skew on pull. Going through the host clock on the
  // server side added one-way request transit (measured +399 ms).
  let skew = initialSkew;
  const toServer = (ms?: number) => (typeof ms === 'number' ? ms - skew : ms);
  return {
    transport: 'NEON EDGE',
    async pull(since) {
      const response = await fetch(`${endpoint(room)}&version=${since}`, { cache: 'no-store' });
      if (!response.ok) throw new Error('link down');
      const wire = (await response.json()) as Wire;
      skew = Date.now() - wire.serverNow;
      return { version: wire.version, session: wire.session, sample: skew };
    },
    async push(session) {
      const response = await fetch(`/api/room?room=${encodeURIComponent(room)}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ session: { ...session, stepTimeMs: toServer(session.stepTimeMs), startAtHostMs: toServer(session.startAtHostMs) } }),
      });
      if (!response.ok) return false;
      const wire = (await response.json()) as Wire;
      skew = Date.now() - wire.serverNow;
      return true;
    },
    close: () => undefined,
  };
};

const openLocal = (room: string, transport: string): Link => {
  const bus = new BroadcastChannel(`pc-${room}`);
  let inbound: Wire | null = null;
  let serial = 0;
  bus.onmessage = (event: MessageEvent<Wire>) => { inbound = event.data; };
  return {
    transport,
    async pull() {
      const wire = inbound;
      inbound = null;
      return wire ? { version: wire.version, session: wire.session, sample: 0 } : null;
    },
    async push(session) {
      serial += 1;
      bus.postMessage({ version: serial, session, serverNow: Date.now() } satisfies Wire);
      return true;
    },
    close: () => bus.close(),
  };
};

const probe = async (room: string): Promise<{ status: number; skew: number }> => {
  try {
    const response = await fetch(`${endpoint(room)}&version=-1`, { cache: 'no-store' });
    if (response.status !== 200) return { status: response.status, skew: 0 };
    const wire = (await response.json()) as Wire;
    return { status: response.status, skew: Date.now() - wire.serverNow };
  } catch {
    return { status: 0, skew: 0 };
  }
};

export async function openLink(room: string): Promise<Link> {
  const { status, skew } = await probe(room);
  if (status >= 200 && status < 300) return openHttp(room, skew);
  if (status === 503) return openLocal(room, 'LOCAL BUS');
  if (status === 500) return openLocal(room, 'DB ERROR');
  return openLocal(room, 'LOCAL BUS');
}
