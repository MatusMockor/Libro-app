export class RequestQueueFullError extends Error {
  constructor(maxWaiting: number) {
    super(`More than ${String(maxWaiting)} requests are waiting for their turn`);
  }
}

interface Waiter {
  readonly admit: () => void;
}

export class RequestPacer {
  private readonly queue: Waiter[] = [];
  private lastStartedAt = Number.NEGATIVE_INFINITY;
  private timer: NodeJS.Timeout | undefined;

  constructor(
    private readonly minIntervalMs: number,
    private readonly maxWaiting: number,
  ) {}

  async paced<T>(work: () => Promise<T>, signal: AbortSignal): Promise<T> {
    signal.throwIfAborted();
    if (this.queue.length === 0 && this.mayStartAt(Date.now())) {
      this.lastStartedAt = Date.now();
      return work();
    }

    if (this.queue.length >= this.maxWaiting) {
      throw new RequestQueueFullError(this.maxWaiting);
    }

    await this.turn(signal);

    return work();
  }

  private turn(signal: AbortSignal): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      const abort = (): void => {
        this.remove(waiter);
        reject(abortReasonOf(signal));
      };
      const waiter: Waiter = {
        admit: () => {
          signal.removeEventListener('abort', abort);
          resolve();
        },
      };
      signal.addEventListener('abort', abort, { once: true });
      this.queue.push(waiter);
      this.schedule();
    });
  }

  private remove(waiter: Waiter): void {
    const index = this.queue.indexOf(waiter);
    if (index >= 0) {
      this.queue.splice(index, 1);
    }

    this.schedule();
  }

  private schedule(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
    const next = this.queue[0];
    if (next === undefined) {
      return;
    }

    const now = Date.now();
    if (!this.mayStartAt(now)) {
      this.timer = setTimeout(
        () => {
          this.schedule();
        },
        this.lastStartedAt + this.minIntervalMs - now,
      );
      return;
    }

    this.queue.shift();
    this.lastStartedAt = now;
    next.admit();
    this.schedule();
  }

  private mayStartAt(now: number): boolean {
    return now - this.lastStartedAt >= this.minIntervalMs;
  }
}

function abortReasonOf(signal: AbortSignal): Error {
  const reason: unknown = signal.reason;

  return reason instanceof Error ? reason : new Error('The request was aborted');
}
