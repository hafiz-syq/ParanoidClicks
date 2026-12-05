// Bumped whenever the meaning of an anchor field changes for readers. Session
// version 2 stores startAtHostMs/stepTimeMs in server epoch; before that they
// were read as the host's own clock, which a stale tab cannot detect on its own.
export const PROTOCOL = 2;

export type Session = {
  protocol: number;
  bpm: number;
  beatsPerBar: number;
  subdivision: number;
  playing: boolean;
  startAtHostMs: number;
  step?: number;
  stepTimeMs?: number;
};

export const DEFAULT_SESSION: Session = {
  protocol: PROTOCOL,
  bpm: 120,
  beatsPerBar: 4,
  subdivision: 1,
  playing: false,
  startAtHostMs: 0,
  step: 0,
  stepTimeMs: 0,
};

export const BPM_MIN = 30;
export const BPM_MAX = 300;

export const clampBpm = (value: number) => Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(value)));

export const makeRoomCode = () =>
  Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, 'X');

export const joinUrl = (room: string) =>
  `${window.location.origin}${window.location.pathname}#room=${room}`;
