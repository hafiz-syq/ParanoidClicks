// Per-room write key held only by the host's own browser. The room code is
// public, so this key is what stops a passer-by from POSTing a new tempo.
const stored = (room: string) => `pc-edit-${room}`;
const memory = new Map<string, string>();

const createKey = () => {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
};

export function roomEditKey(room: string): string {
  const cached = memory.get(room);
  if (cached) return cached;
  let value = '';
  try {
    value = localStorage.getItem(stored(room)) ?? '';
    if (!value) {
      value = createKey();
      localStorage.setItem(stored(room), value);
    }
  } catch {
    value ||= createKey();
  }
  memory.set(room, value);
  return value;
}
