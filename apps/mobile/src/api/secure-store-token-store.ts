import * as SecureStore from 'expo-secure-store';
import type { SessionTokens, TokenStore } from './token-store';

const SESSION_TOKENS_KEY = 'libro.sessionTokens';
const SESSION_ENDED_KEY = 'libro.sessionEnded';

export type SecureKeyValueStore = Pick<
  typeof SecureStore,
  'getItemAsync' | 'setItemAsync' | 'deleteItemAsync'
>;

export class SecureStoreTokenStore implements TokenStore {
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
    if (tokens === undefined || (await this.isEnded())) {
      await bestEffort(this.clear());

      return undefined;
    }

    return tokens;
  }

  async save(tokens: SessionTokens): Promise<void> {
    if (await this.isEnded()) {
      await this.secureStore.deleteItemAsync(SESSION_TOKENS_KEY);
      await this.secureStore.deleteItemAsync(SESSION_ENDED_KEY);
    }

    await this.secureStore.setItemAsync(
      SESSION_TOKENS_KEY,
      JSON.stringify({
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        accessTokenExpiresAt: tokens.accessTokenExpiresAt,
      }),
    );
  }

  async clear(): Promise<void> {
    await bestEffort(this.secureStore.setItemAsync(SESSION_ENDED_KEY, 'true'));
    await this.secureStore.deleteItemAsync(SESSION_TOKENS_KEY);
    await bestEffort(this.secureStore.deleteItemAsync(SESSION_ENDED_KEY));
  }

  private async isEnded(): Promise<boolean> {
    return (await this.secureStore.getItemAsync(SESSION_ENDED_KEY)) !== null;
  }
}

async function bestEffort(operation: Promise<void>): Promise<void> {
  await operation.catch(() => undefined);
}

function parseSessionTokens(stored: string): SessionTokens | undefined {
  const value = parseJson(stored);
  if (typeof value !== 'object' || value === null) {
    return undefined;
  }

  const { accessToken, refreshToken, accessTokenExpiresAt } = value as Record<string, unknown>;
  if (typeof accessToken !== 'string' || typeof refreshToken !== 'string') {
    return undefined;
  }

  if (typeof accessTokenExpiresAt !== 'number' || !Number.isFinite(accessTokenExpiresAt)) {
    return undefined;
  }

  return { accessToken, refreshToken, accessTokenExpiresAt };
}

function parseJson(stored: string): unknown {
  try {
    return JSON.parse(stored);
  } catch {
    return undefined;
  }
}
