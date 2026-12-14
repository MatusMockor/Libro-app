import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  RequestPacer,
  RequestQueueFullError,
} from '../../../src/modules/books/sources/request-pacer.js';

interface Start {
  readonly label: string;
  readonly at: number;
}

function recorder() {
  const starts: Start[] = [];
  const request = (pacer: RequestPacer, label: string, signal: AbortSignal) =>
    pacer.paced(() => {
      starts.push({ label, at: Date.now() });
      return Promise.resolve(label);
    }, signal);

  return { starts, request };
}

function gapsOf(starts: readonly Start[]): number[] {
  return starts.slice(1).map(({ at }, index) => at - (starts[index]?.at ?? at));
}

describe('RequestPacer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts waiting requests in their order, at least the interval apart', async () => {
    const pacer = new RequestPacer(100, 5);
    const { starts, request } = recorder();
    const signal = new AbortController().signal;

    const all = Promise.all(['a', 'b', 'c', 'd'].map((label) => request(pacer, label, signal)));
    await vi.advanceTimersByTimeAsync(1000);

    await expect(all).resolves.toEqual(['a', 'b', 'c', 'd']);
    expect(starts.map(({ label }) => label)).toEqual(['a', 'b', 'c', 'd']);
    expect(gapsOf(starts).every((gap) => gap >= 100)).toBe(true);
  });

  it('refuses a request when too many wait for their turn', async () => {
    const pacer = new RequestPacer(1000, 1);
    const { request } = recorder();
    const signal = new AbortController().signal;

    await request(pacer, 'first', signal);
    const waiting = request(pacer, 'waiting', signal);

    await expect(request(pacer, 'refused', signal)).rejects.toBeInstanceOf(RequestQueueFullError);
    await vi.advanceTimersByTimeAsync(1000);
    await expect(waiting).resolves.toBe('waiting');
  });

  it('stops waiting when the deadline passes and never starts the request', async () => {
    const pacer = new RequestPacer(1000, 5);
    const { starts, request } = recorder();
    const deadline = new AbortController();

    await request(pacer, 'first', new AbortController().signal);
    const waiting = request(pacer, 'late', deadline.signal);
    deadline.abort(new Error('deadline'));

    await expect(waiting).rejects.toThrow('deadline');
    await vi.advanceTimersByTimeAsync(5000);
    expect(starts.map(({ label }) => label)).toEqual(['first']);
  });

  it('gives the turn of a request that stopped waiting to the next one', async () => {
    const pacer = new RequestPacer(100, 1);
    const { starts, request } = recorder();
    const deadline = new AbortController();
    const signal = new AbortController().signal;

    await request(pacer, 'first', signal);
    const givingUp = request(pacer, 'giving up', deadline.signal);
    await vi.advanceTimersByTimeAsync(20);
    deadline.abort(new Error('deadline'));
    await expect(givingUp).rejects.toThrow('deadline');
    const next = request(pacer, 'next', signal);
    await vi.advanceTimersByTimeAsync(79);
    expect(starts.map(({ label }) => label)).toEqual(['first']);
    await vi.advanceTimersByTimeAsync(1);

    await expect(next).resolves.toBe('next');
    expect(starts.map(({ label }) => label)).toEqual(['first', 'next']);
    expect(gapsOf(starts)).toEqual([100]);
  });

  it('keeps the interval between actual starts after the event loop stalled', async () => {
    const pacer = new RequestPacer(60, 5);
    const { starts, request } = recorder();
    const signal = new AbortController().signal;

    await request(pacer, 'a', signal);
    const waiting = Promise.all([request(pacer, 'b', signal), request(pacer, 'c', signal)]);
    vi.setSystemTime(Date.now() + 250);
    await vi.advanceTimersByTimeAsync(60);
    expect(starts.map(({ label }) => label)).toEqual(['a', 'b']);
    await vi.advanceTimersByTimeAsync(60);

    await expect(waiting).resolves.toEqual(['b', 'c']);
    expect(gapsOf(starts).every((gap) => gap >= 60)).toBe(true);
  });
});
