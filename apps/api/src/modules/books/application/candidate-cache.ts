import type { BookCandidate } from '../domain/book-candidate.js';

interface Entry {
  readonly candidates: readonly BookCandidate[];
  readonly expiresAt: number;
}

export class CandidateCache {
  private readonly entries = new Map<string, Entry>();

  constructor(
    private readonly ttlMs: number,
    private readonly maxEntries: number,
  ) {}

  get(query: string): readonly BookCandidate[] | undefined {
    const entry = this.entries.get(query);
    if (entry === undefined) {
      return undefined;
    }

    this.entries.delete(query);
    if (entry.expiresAt <= Date.now()) {
      return undefined;
    }

    this.entries.set(query, entry);
    return entry.candidates;
  }

  set(query: string, candidates: readonly BookCandidate[]): void {
    this.entries.delete(query);
    this.entries.set(query, { candidates, expiresAt: Date.now() + this.ttlMs });
    for (const oldest of this.entries.keys()) {
      if (this.entries.size <= this.maxEntries) {
        return;
      }

      this.entries.delete(oldest);
    }
  }
}
