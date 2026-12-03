export function calculateMedianOffset(samples: number[]): number {
  if (samples.length === 0) return 0;
  const sorted = [...samples].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function computeSingleSample(t0: number, tServer: number, t1: number): number {
  const rtt = t1 - t0;
  return tServer - (t0 + rtt / 2);
}
