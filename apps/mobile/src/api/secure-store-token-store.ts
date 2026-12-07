import * as SecureStore from 'expo-secure-store';
import type { AccessTokenSource } from './access-token-source';
import type { SessionTokens, TokenStore } from './token-store';

const SESSION_TOKENS_KEY = 'libro.sessionTokens';

export type SecureKeyValueStore = Pick<
  typeof SecureStore,
  'getItemAsync' | 'setItemAsync' | 'deleteItemAsync'
>;

export class SecureStoreTokenStore implements TokenStore, AccessTokenSource {
  private readonly secureStore: SecureKeyValueStore;

  constructor(secureStore: SecureKeyValueStore = SecureStore) {
    this.secureStore = secureStore;
  }

  async read(): Promise<SessionTokens | undefined> {
    const stored = await this.secureStore.getItemAsync(SESSION_TOKENS_KEY);
    if (stored === null) {
      return undefined;
    }

    const tokens = parseSessionTokens(stored);
    if (tokens === undefined) {
      await this.clear();
    }

    return tokens;
  }

  async save(tokens: SessionTokens): Promise<void> {
    await this.secureStore.setItemAsync(
      SESSION_TOKENS_KEY,
      JSON.stringify({ accessToken: tokens.accessToken, refreshToken: tokens.refreshToken }),
    );
  }

  async clear(): Promise<void> {
    await this.secureStore.deleteItemAsync(SESSION_TOKENS_KEY);
  }

  async current(): Promise<string | undefined> {
    const tokens = await this.read();

    return tokens?.accessToken;
  }
}

function parseSessionTokens(stored: string): SessionTokens | undefined {
  const value = parseJson(stored);
  if (typeof value !== 'object' || value === null) {
    return undefined;
  }

  const { accessToken, refreshToken } = value as Record<string, unknown>;
  if (typeof accessToken !== 'string' || typeof refreshToken !== 'string') {
    return undefined;
  }

  return { accessToken, refreshToken };
}

function parseJson(stored: string): unknown {
  try {
    return JSON.parse(stored);
  } catch {
    return undefined;
  }
}
