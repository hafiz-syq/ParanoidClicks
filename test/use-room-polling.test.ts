// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useRoomPolling } from '../src/lib/useRoomPolling';

const setup = () => ({ enabled: true, poll: vi.fn(async () => undefined), active: false });
const advance = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

afterEach(() => {
  vi.useRealTimers();
});

it('polls every 200 ms for the first five seconds, then every second', async () => {
  vi.useFakeTimers();
  const options = setup();
  renderHook(() => useRoomPolling(options));

  await advance(1000);
  const warm = options.poll.mock.calls.length;
  expect(warm).toBeGreaterThanOrEqual(5);

  await advance(4000);
  options.poll.mockClear();
  await advance(4000);
  const steady = options.poll.mock.calls.length;
  expect(steady).toBeGreaterThanOrEqual(3);
  expect(steady).toBeLessThanOrEqual(5);
});

it('backs off to 3 s and then 10 s while the room sits idle', async () => {
  vi.useFakeTimers();
  const options = setup();
  renderHook(() => useRoomPolling(options));

  await advance(45000);
  options.poll.mockClear();
  await advance(60000);
  const idle = options.poll.mock.calls.length;
  expect(idle).toBeGreaterThanOrEqual(10);
  expect(idle).toBeLessThanOrEqual(20);

  options.poll.mockClear();
  await advance(60000);
  const deep = options.poll.mock.calls.length;
  expect(deep).toBeGreaterThanOrEqual(4);
  expect(deep).toBeLessThanOrEqual(8);
});

it('stays at one second while the transport is playing', async () => {
  vi.useFakeTimers();
  const options = { ...setup(), active: true };
  renderHook(() => useRoomPolling(options));

  await advance(60000);
  options.poll.mockClear();
  await advance(10000);
  expect(options.poll.mock.calls.length).toBeGreaterThanOrEqual(8);
});

it('snaps back to the fast cadence when the session changes', async () => {
  vi.useFakeTimers();
  const options = { ...setup(), activityKey: 'idle' };
  const { rerender } = renderHook((props) => useRoomPolling(props), { initialProps: options });

  await advance(120000);
  options.poll.mockClear();
  rerender({ ...options, activityKey: 'changed' });
  await advance(5000);
  const afterChange = options.poll.mock.calls.length;
  expect(afterChange).toBeGreaterThanOrEqual(4);
});

it('keeps polling in a hidden tab so background guests stay in sync', async () => {
  vi.useFakeTimers();
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
  try {
    const options = setup();
    renderHook(() => useRoomPolling(options));
    await advance(5000);
    expect(options.poll.mock.calls.length).toBeGreaterThanOrEqual(2);
  } finally {
    delete (document as unknown as { hidden?: boolean }).hidden;
  }
});
