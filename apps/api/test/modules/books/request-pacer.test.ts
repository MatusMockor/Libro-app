import { describe, expect, it } from 'vitest';
import {
  RequestPacer,
  RequestQueueFullError,
} from '../../../src/modules/books/sources/request-pacer.js';

describe('RequestPacer', () => {
  it('starts requests at least the interval apart', async () => {
    const pacer = new RequestPacer(40, 5);
    const signal = AbortSignal.timeout(5000);
    const startedAt: number[] = [];

    await Promise.all(
      [1, 2, 3].map(() =>
        pacer.paced(() => {
          startedAt.push(Date.now());
          return Promise.resolve();
        }, signal),
      ),
    );

    const gaps = startedAt.slice(1).map((at, index) => at - (startedAt[index] ?? at));
    expect(gaps).toHaveLength(2);
    expect(gaps.every((gap) => gap >= 35)).toBe(true);
  });

  it('refuses a request when too many wait for their turn', async () => {
    const pacer = new RequestPacer(1000, 1);
    const controller = new AbortController();
    const work = () => Promise.resolve('done');

    const first = pacer.paced(work, controller.signal);
    const waiting = pacer.paced(work, controller.signal);

    await expect(pacer.paced(work, controller.signal)).rejects.toBeInstanceOf(
      RequestQueueFullError,
    );
    await expect(first).resolves.toBe('done');
    controller.abort();
    await expect(waiting).rejects.toThrow();
  });

  it('stops waiting when the deadline passes', async () => {
    const pacer = new RequestPacer(10_000, 5);
    await pacer.paced(() => Promise.resolve(), AbortSignal.timeout(1000));

    await expect(pacer.paced(() => Promise.resolve(), AbortSignal.timeout(20))).rejects.toThrow();
  });

  it('gives the slot of a request that stopped waiting to the next one', async () => {
    const pacer = new RequestPacer(150, 1);
    const firstStartedAt = Date.now();
    await pacer.paced(() => Promise.resolve(), AbortSignal.timeout(5000));

    await expect(pacer.paced(() => Promise.resolve(), AbortSignal.timeout(20))).rejects.toThrow();
    const thirdStartedAt = await pacer.paced(
      () => Promise.resolve(Date.now()),
      AbortSignal.timeout(5000),
    );

    expect(thirdStartedAt - firstStartedAt).toBeGreaterThanOrEqual(145);
    expect(thirdStartedAt - firstStartedAt).toBeLessThan(260);
  });

  it('keeps the interval between actual starts after the event loop stalled', async () => {
    const pacer = new RequestPacer(60, 5);
    const signal = AbortSignal.timeout(5000);
    const startedAt: number[] = [];
    const start = () => {
      startedAt.push(Date.now());
      return Promise.resolve();
    };

    await pacer.paced(start, signal);
    const waiting = Promise.all([pacer.paced(start, signal), pacer.paced(start, signal)]);
    const stallUntil = Date.now() + 250;
    while (Date.now() < stallUntil) {
      Math.sqrt(Date.now());
    }
    await waiting;

    const gaps = startedAt.slice(1).map((at, index) => at - (startedAt[index] ?? at));
    expect(gaps).toHaveLength(2);
    expect(gaps.every((gap) => gap >= 60)).toBe(true);
  });
});
