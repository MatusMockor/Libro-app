import { setTimeout as sleep } from 'node:timers/promises';

export class RequestQueueFullError extends Error {
  constructor(maxWaiting: number) {
    super(`More than ${String(maxWaiting)} requests are waiting for their turn`);
  }
}

export class RequestPacer {
  private nextStartAt = Number.NEGATIVE_INFINITY;
  private waiting = 0;

  constructor(
    private readonly minIntervalMs: number,
    private readonly maxWaiting: number,
  ) {}

  async paced<T>(work: () => Promise<T>, signal: AbortSignal): Promise<T> {
    signal.throwIfAborted();
    const now = Date.now();
    const startAt = Math.max(now, this.nextStartAt);
    const waitMs = startAt - now;
    if (waitMs > 0 && this.waiting >= this.maxWaiting) {
      throw new RequestQueueFullError(this.maxWaiting);
    }

    this.nextStartAt = startAt + this.minIntervalMs;
    if (waitMs <= 0) {
      return work();
    }

    this.waiting += 1;
    try {
      await sleep(waitMs, undefined, { signal });
    } finally {
      this.waiting -= 1;
    }

    return work();
  }
}
