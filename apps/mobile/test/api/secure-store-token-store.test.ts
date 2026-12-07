import { describe, expect, it } from '@jest/globals';
import { SecureStoreTokenStore } from '../../src/api';
import { InMemorySecureStore } from '../support/in-memory-secure-store';

const FIRST = { accessToken: 'access-1', refreshToken: 'refresh-1', accessTokenExpiresAt: 1000 };
const SECOND = { accessToken: 'access-2', refreshToken: 'refresh-2', accessTokenExpiresAt: 2000 };

describe('secure store token store', () => {
  it('reads nothing before a sign-in', async () => {
    const store = new SecureStoreTokenStore(new InMemorySecureStore());

    expect(await store.read()).toBeUndefined();
  });

  it('keeps both tokens in one entry and replaces them together', async () => {
    const secureStore = new InMemorySecureStore();
    const store = new SecureStoreTokenStore(secureStore);

    await store.save(FIRST);
    await store.save(SECOND);

    expect(await store.read()).toEqual(SECOND);
    expect(secureStore.entries.size).toBe(1);
  });

  it('forgets both tokens on clear', async () => {
    const secureStore = new InMemorySecureStore();
    const store = new SecureStoreTokenStore(secureStore);
    await store.save(FIRST);

    await store.clear();

    expect(await store.read()).toBeUndefined();
    expect(secureStore.entries.size).toBe(0);
  });

  it('never reads tokens back that a failed clear left behind', async () => {
    const secureStore = new InMemorySecureStore();
    const store = new SecureStoreTokenStore(secureStore);
    await store.save(FIRST);
    secureStore.failDeletes = true;

    await expect(store.clear()).rejects.toThrow();

    expect(await new SecureStoreTokenStore(secureStore).read()).toBeUndefined();
    secureStore.failDeletes = false;
    expect(await store.read()).toBeUndefined();
    expect(secureStore.entries.size).toBe(0);
  });

  it('reads the tokens of a sign-in saved after a failed clear', async () => {
    const secureStore = new InMemorySecureStore();
    const store = new SecureStoreTokenStore(secureStore);
    await store.save(FIRST);
    secureStore.failDeletes = true;
    await expect(store.clear()).rejects.toThrow();
    secureStore.failDeletes = false;

    await store.save(SECOND);

    expect(await store.read()).toEqual(SECOND);
    expect(secureStore.entries.size).toBe(1);
  });

  it('answers a failed save when the sign-out marker cannot be removed', async () => {
    const secureStore = new InMemorySecureStore();
    const store = new SecureStoreTokenStore(secureStore);
    await store.save(FIRST);
    secureStore.failDeletes = true;
    await expect(store.clear()).rejects.toThrow();

    await expect(store.save(SECOND)).rejects.toThrow();

    expect(await new SecureStoreTokenStore(secureStore).read()).toBeUndefined();
    secureStore.failDeletes = false;
    expect(await store.read()).toBeUndefined();
    expect(secureStore.entries.size).toBe(0);
  });

  it('writes no tokens when removing the sign-out marker fails after removing it', async () => {
    const secureStore = new InMemorySecureStore();
    const store = new SecureStoreTokenStore(secureStore);
    await store.save(FIRST);
    secureStore.failDeletes = true;
    await expect(store.clear()).rejects.toThrow();
    secureStore.failDeletes = false;
    secureStore.failAfterDeleting.add('libro.sessionEnded');

    await expect(store.save(SECOND)).rejects.toThrow();

    secureStore.failAfterDeleting.clear();
    expect(await new SecureStoreTokenStore(secureStore).read()).toBeUndefined();
    expect(secureStore.entries.size).toBe(0);
  });

  it('writes no tokens when the sign-out marker cannot be read', async () => {
    const secureStore = new InMemorySecureStore();
    const store = new SecureStoreTokenStore(secureStore);
    secureStore.failReads = true;

    await expect(store.save(FIRST)).rejects.toThrow();

    expect(secureStore.entries.size).toBe(0);
  });

  it.each([
    'not json',
    'null',
    '"access-1"',
    '{"accessToken":"access-1"}',
    '{"accessToken":1,"refreshToken":"r","accessTokenExpiresAt":1}',
    '{"accessToken":"access-1","refreshToken":"refresh-1"}',
    '{"accessToken":"access-1","refreshToken":"refresh-1","accessTokenExpiresAt":"1"}',
  ])('clears a malformed stored value %s', async (stored) => {
    const secureStore = new InMemorySecureStore();
    const store = new SecureStoreTokenStore(secureStore);
    await secureStore.setItemAsync('libro.sessionTokens', stored);

    expect(await store.read()).toBeUndefined();
    expect(secureStore.entries.size).toBe(0);
  });
});
