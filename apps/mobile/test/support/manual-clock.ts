import type { Clock } from '../../src/auth/clock';

export class ManualClock implements Clock {
  private current: number;

  constructor(start = 1_800_000_000_000) {
    this.current = start;
  }

  now(): number {
    return this.current;
  }

  advance(milliseconds: number): void {
    this.current += milliseconds;
  }
}
