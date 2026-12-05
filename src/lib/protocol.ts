import { PROTOCOL } from './roomTypes';

// The host stamps the protocol on every write. A session without the marker was
// written by an older bundle whose anchors used the host clock, and a session
// from a newer marker may use fields this one does not know: either way the
// anchor can be misread, so the reader is told to reload instead of guessing.
export const isForeignProtocol = (session: { protocol?: number }): boolean =>
  session.protocol !== PROTOCOL;
