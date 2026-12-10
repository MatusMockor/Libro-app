import { setTimeout as sleep } from 'node:timers/promises';

export class RequestPacer {
  private next: Promise<void> = Promise.resolve();
  private lastStartedAt = Number.NEGATIVE_INFINITY;

  constructor(private readonly minIntervalMs: number) {}

  paced<T>(work: () => Promise<T>): Promise<T> {
    const turn = this.next.then(() => this.waitForTurn());
    this.next = turn.catch(() => undefined);

    return turn.then(work);
  }

  private async waitForTurn(): Promise<void> {
    const waitMs = this.lastStartedAt + this.minIntervalMs - Date.now();
    if (waitMs > 0) {
      await sleep(waitMs);
    }

    this.lastStartedAt = Date.now();
  }
}
