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
});
