import type { SecureKeyValueStore } from '../../src/api';

export class InMemorySecureStore implements SecureKeyValueStore {
  readonly entries = new Map<string, string>();

  getItemAsync(key: string): Promise<string | null> {
    return Promise.resolve(this.entries.get(key) ?? null);
  }

  setItemAsync(key: string, value: string): Promise<void> {
    this.entries.set(key, value);

    return Promise.resolve();
  }

  deleteItemAsync(key: string): Promise<void> {
    this.entries.delete(key);

    return Promise.resolve();
  }
}
