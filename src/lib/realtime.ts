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

const openHttp = (room: string, seed: Wire, editKey?: string, initialSkewSamples?: number[]): Link => {
  // The stored anchor is server epoch: the host converts its own clock on push,
  // the guest adds its receipt skew on pull. Going through the host clock on the
  // server side added one-way request transit (measured +399 ms).
  const skewSamples: number[] = [...(initialSkewSamples ?? [])];
  const medianSkew = () => {
    if (skewSamples.length === 0) return Date.now() - seed.serverNow;
    const sorted = [...skewSamples].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)];
  };
  let skew = medianSkew();
  let pending: Wire | null = seed; // the open probe already fetched this state
  const toServer = (ms?: number) => (typeof ms === 'number' ? ms - skew : ms);
  const take = (wire: Wire): Pull => {
    skewSamples.push(Date.now() - wire.serverNow);
    if (skewSamples.length > 9) skewSamples.shift();
    skew = medianSkew();
    return { version: wire.version, session: wire.session, sample: skew };
  };
  return {
    transport: 'NEON EDGE',
    async pull(since) {
      const seeded = pending;
      pending = null;
      if (seeded) return take(seeded);
      const response = await fetch(`${endpoint(room)}&version=${since}`, { cache: 'no-store' });
      if (!response.ok) throw new Error('link down');
      return take((await response.json()) as Wire);
    },
    async push(session) {
      const response = await fetch(endpoint(room), {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(editKey ? { 'x-edit-key': editKey } : {}) },
        body: JSON.stringify({ session: { ...session, stepTimeMs: toServer(session.stepTimeMs), startAtHostMs: toServer(session.startAtHostMs) } }),
      });
      if (response.status === 403) throw new Error('edit-key-rejected');
      if (!response.ok) return false;
      take((await response.json()) as Wire);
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

const probe = async (room: string): Promise<{ status: number; wire: Wire | null }> => {
  try {
    const response = await fetch(`${endpoint(room)}&version=-1`, { cache: 'no-store' });
    if (response.status !== 200) return { status: response.status, wire: null };
    return { status: response.status, wire: (await response.json()) as Wire };
  } catch {
    return { status: 0, wire: null };
  }
};

// Warm up the skew estimate with several samples so a host does not publish
// its first boundary with a single noisy (RTT/2) offset measurement.
const warmupSkew = async (room: string, samples = 3): Promise<{ wire: Wire; skews: number[] } | null> => {
  const skews: number[] = [];
  let last: Wire | null = null;
  for (let i = 0; i < samples; i++) {
    const { wire } = await probe(room);
    if (wire) {
      last = wire;
      skews.push(Date.now() - wire.serverNow);
    }
    await new Promise((r) => setTimeout(r, 60));
  }
  if (!last) return null;
  return { wire: last, skews };
};

export async function openLink(room: string, editKey?: string, warmup = false): Promise<Link> {
  if (warmup) {
    const result = await warmupSkew(room);
    if (result) return openHttp(room, result.wire, editKey, result.skews);
  }
  const { status, wire } = await probe(room);
  if (wire) return openHttp(room, wire, editKey);
  return openLocal(room, status === 500 ? 'DB ERROR' : 'LOCAL BUS');
}
