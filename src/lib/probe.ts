// Development diagnostic for the start path. Enabled by the dev build or by
// adding ?probe to the URL, so a deployed build can be inspected without
// shipping any behaviour change or UI to normal visitors.
type Point = { tag: string; at: number; values: Record<string, number> };

export const probeOn = () =>
  import.meta.env.DEV || new URLSearchParams(window.location.search).has('probe');

export function probePoint(tag: string, fields: Record<string, number>) {
  if (!probeOn()) return;
  if (typeof window === 'undefined') return;
  const store = window as unknown as { __probe?: Point[] };
  const point = { tag, at: Date.now(), values: fields };
  store.__probe = [...(store.__probe ?? []), point];
  const text = Object.entries(fields)
    .map(([key, value]) => `${key}=${Math.round(value)}`)
    .join(' ');
  console.log(`[probe] ${tag} ${text}`);
}
