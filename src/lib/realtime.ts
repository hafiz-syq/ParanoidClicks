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

const openHttp = (room: string): Link => ({
  transport: 'NEON EDGE',
  async pull(since) {
    const response = await fetch(`${endpoint(room)}&version=${since}`, { cache: 'no-store' });
    if (!response.ok) throw new Error('link down');
    const wire = (await response.json()) as Wire;
    // serverNow is stamped after the DB round-trip, so the receipt skew is
    // accurate to the response transit instead of RTT/2 (which absorbed the query).
    return { version: wire.version, session: wire.session, sample: Date.now() - wire.serverNow };
  },
  async push(session) {
    const response = await fetch(`/api/room?room=${encodeURIComponent(room)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ session, hostNowMs: Date.now() }),
    });
    return response.ok;
  },
  close: () => undefined,
});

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

const probe = async (room: string): Promise<number> => {
  try {
    const response = await fetch(`${endpoint(room)}&version=-1`, { cache: 'no-store' });
    return response.status;
  } catch {
    return 0;
  }
};

export async function openLink(room: string): Promise<Link> {
  const status = await probe(room);
  if (status >= 200 && status < 300) return openHttp(room);
  if (status === 503) return openLocal(room, 'LOCAL BUS');
  if (status === 500) return openLocal(room, 'DB ERROR');
  return openLocal(room, 'LOCAL BUS');
}
