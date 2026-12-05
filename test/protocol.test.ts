import { describe, expect, it } from 'vitest';
import { isForeignProtocol } from '../src/lib/protocol';
import { DEFAULT_SESSION, PROTOCOL } from '../src/lib/roomTypes';

describe('isForeignProtocol', () => {
  it('accepts a session written by this bundle', () => {
    expect(isForeignProtocol(DEFAULT_SESSION)).toBe(false);
  });

  it('flags a legacy session without the marker', () => {
    expect(isForeignProtocol({ ...DEFAULT_SESSION, protocol: undefined })).toBe(true);
  });

  it('flags a session written by a newer bundle', () => {
    expect(isForeignProtocol({ ...DEFAULT_SESSION, protocol: PROTOCOL + 1 })).toBe(true);
  });
});
