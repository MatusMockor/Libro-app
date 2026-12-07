import type { SecureKeyValueStore } from '../../src/api';

export interface Barrier {
  readonly reached: Promise<void>;
  release(): void;
}

interface HeldWrite {
  readonly reached: () => void;
  readonly released: Promise<void>;
}

export class InMemorySecureStore implements SecureKeyValueStore {
  readonly entries = new Map<string, string>();
  failReads = false;
  failWrites = false;
  failDeletes = false;
  readonly failAfterDeleting = new Set<string>();
  private heldWrites: HeldWrite[] = [];

  getItemAsync(key: string): Promise<string | null> {
    if (this.failReads) {
      return Promise.reject(new Error('Secure store read failed'));
    }

    return Promise.resolve(this.entries.get(key) ?? null);
  }

  async setItemAsync(key: string, value: string): Promise<void> {
    const held = this.heldWrites.shift();
    if (held !== undefined) {
      held.reached();
      await held.released;
    }

    if (this.failWrites) {
      return Promise.reject(new Error('Secure store write failed'));
    }

    this.entries.set(key, value);
  }

  deleteItemAsync(key: string): Promise<void> {
    if (this.failDeletes) {
      return Promise.reject(new Error('Secure store delete failed'));
    }

    this.entries.delete(key);
    if (this.failAfterDeleting.has(key)) {
      return Promise.reject(new Error('Secure store delete failed after deleting'));
    }

    return Promise.resolve();
  }

  holdNextWrite(): Barrier {
    let reached: () => void = () => undefined;
    let release: () => void = () => undefined;
    const reachedPromise = new Promise<void>((resolve) => (reached = resolve));
    const released = new Promise<void>((resolve) => (release = resolve));
    this.heldWrites.push({ reached, released });

    return { reached: reachedPromise, release };
  }

  reset(): void {
    this.entries.clear();
    this.failReads = false;
    this.failWrites = false;
    this.failDeletes = false;
    this.failAfterDeleting.clear();
    this.heldWrites = [];
  }
}
