import { calculateMedianOffset } from './clockSync';
import { BPM_MAX, BPM_MIN } from './roomTypes';

export function bpmFromTaps(taps: number[]): number | null {
  if (taps.length < 2) return null;
  const gaps = taps
    .slice(1)
    .map((tap, index) => tap - taps[index])
    .filter((gap) => gap > 150 && gap < 2000);
  if (gaps.length === 0) return null;
  const bpm = 60000 / calculateMedianOffset(gaps);
  return Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(bpm)));
}
