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
