// Per-room write key held only by the host's own browser. The room code is
// public, so this key is what stops a passer-by from POSTing a new tempo.
const stored = (room: string) => `pc-edit-${room}`;

const createKey = () => {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
};

export function roomEditKey(room: string): string {
  let value = '';
  try {
    value = localStorage.getItem(stored(room)) ?? '';
    if (!value) {
      value = createKey();
      localStorage.setItem(stored(room), value);
    }
  } catch {
    value = createKey();
  }
  return value;
}

// Import a key from another device (e.g. pasted from clipboard).
// Returns true if the key was valid and stored.
export function importEditKey(room: string, key: string): boolean {
  if (!/^[a-f0-9]{32}$/i.test(key)) return false;
  try {
    localStorage.setItem(stored(room), key);
  } catch {
    return false;
  }
  return true;
}
