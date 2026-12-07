import type { BoundAccessToken, SessionCredentials, SessionTokens, TokenStore } from '../api';
import type { IssuedSession, SessionRenewalApi } from './auth-api';
import type { AuthStatus, SessionControl } from './auth-services';
import type { Clock } from './clock';
import { ObservableValue, type ReadableValue } from './observable-value';
import { clientProblem, failed, succeeded, type Outcome } from './outcome';
import { SerialQueue } from './serial-queue';
import type { SessionGenerations, SignInAttempt, SignInAttempts } from './session-ports';

export const REFRESH_AHEAD_MS = 60_000;
export const SIGN_IN_SUPERSEDED = 'sign_in_superseded';
export const STORAGE_UNAVAILABLE = 'storage_unavailable';

const SESSION_ENDING_PROBLEMS: ReadonlySet<string> = new Set([
  'invalid_refresh_token',
  'validation_failed',
]);

export interface SessionManagerOptions {
  readonly store: TokenStore;
  readonly api: SessionRenewalApi;
  readonly clock: Clock;
}

export class SessionManager
  implements SessionCredentials, SessionControl, SignInAttempts, SessionGenerations
{
  private readonly store: TokenStore;
  private readonly api: SessionRenewalApi;
  private readonly clock: Clock;
  private readonly storage = new SerialQueue();
  private readonly authStatus = new ObservableValue<AuthStatus>('restoring');
  private readonly unfinishedSignOut = new ObservableValue(false);
  private unrevokedRefreshToken: string | undefined;
  private tokens: SessionTokens | undefined;
  private refreshing: Promise<void> | undefined;
  private tokensUnsaved = false;
  private generation = 0;
  private attempts = 0;
  private endings = 0;
  private storageOwner = 0;

  constructor(options: SessionManagerOptions) {
    this.store = options.store;
    this.api = options.api;
    this.clock = options.clock;
  }

  get status(): ReadableValue<AuthStatus> {
    return this.authStatus;
  }

  get signOutUnfinished(): ReadableValue<boolean> {
    return this.unfinishedSignOut;
  }

  currentGeneration(): number {
    return this.generation;
  }

  isCurrent(generation: number): boolean {
    return generation === this.generation;
  }

  async restore(): Promise<void> {
    if (this.authStatus.get() !== 'restoring') {
      return;
    }

    const generation = this.generation;
    const stored = await this.storage.run(() => this.store.read()).catch(() => undefined);
    if (!this.isCurrent(generation)) {
      return;
    }

    this.tokens = stored;
    this.authStatus.set(stored === undefined ? 'signedOut' : 'signedIn');
  }

  begin(): SignInAttempt {
    this.attempts += 1;
    const attempt = this.attempts;
    const endings = this.endings;

    return {
      complete: (session) => this.complete(attempt, endings, session),
    };
  }

  async accessToken(): Promise<BoundAccessToken | undefined> {
    const tokens = this.tokens;
    if (tokens !== undefined && this.expiresSoon(tokens)) {
      await this.refreshOnce();
    }

    await this.saveUnsavedTokens();

    return this.bound();
  }

  async renew(rejected: BoundAccessToken): Promise<BoundAccessToken | undefined> {
    if (!this.isCurrent(rejected.generation) || this.tokens?.accessToken !== rejected.accessToken) {
      await this.saveUnsavedTokens();

      return this.bound();
    }

    await this.refreshOnce();

    return this.bound();
  }

  async signOut(): Promise<Outcome<void>> {
    const refreshToken = this.tokens?.refreshToken;
    const ending = this.end();
    const endings = this.endings;
    const ownerAfterClear = this.storage.run(() => Promise.resolve(this.storageOwner));
    const ended = await ending;
    const owner = await ownerAfterClear;
    const ownsSignOut = () => endings === this.endings && owner === this.storageOwner;
    if (ownsSignOut()) {
      this.recordSignOut(ended.ok, refreshToken);
    }

    const revoked = await this.revoke(refreshToken);
    if (revoked && ownsSignOut()) {
      this.unrevokedRefreshToken = undefined;
    }

    return ended;
  }

  async retrySignOut(): Promise<Outcome<void>> {
    if (!this.unfinishedSignOut.get()) {
      return succeeded(undefined);
    }

    const endings = this.endings;
    const owner = this.storageOwner;
    const refreshToken = this.unrevokedRefreshToken;
    const cleared = await this.clearStorage(() => this.clearIfOwner(owner));
    const revoked = await this.revoke(refreshToken);
    if (!cleared) {
      this.forgetRevokedToken(endings, revoked);

      return failed(clientProblem(STORAGE_UNAVAILABLE));
    }

    if (endings === this.endings) {
      this.forgetUnfinishedSignOut();
    }

    return succeeded(undefined);
  }

  private async end(): Promise<Outcome<void>> {
    this.generation += 1;
    this.endings += 1;
    this.forgetTokens();
    this.authStatus.set('signedOut');
    const cleared = await this.clearStorage(() => this.clearStore());
    if (!cleared) {
      return failed(clientProblem(STORAGE_UNAVAILABLE));
    }

    return succeeded(undefined);
  }

  private clearStorage(clear: () => Promise<void>): Promise<boolean> {
    return this.storage.run(clear).then(
      () => true,
      () => false,
    );
  }

  private clearIfOwner(owner: number): Promise<void> {
    if (owner !== this.storageOwner) {
      return Promise.resolve();
    }

    return this.clearStore();
  }

  private async clearStore(): Promise<void> {
    await this.store.clear();
    this.storageOwner += 1;
  }

  private async saveStore(tokens: SessionTokens): Promise<void> {
    await this.store.save(tokens);
    this.storageOwner += 1;
  }

  private async revoke(refreshToken: string | undefined): Promise<boolean> {
    if (refreshToken === undefined) {
      return true;
    }

    return (await this.api.logout(refreshToken)).ok;
  }

  private recordSignOut(cleared: boolean, refreshToken: string | undefined): void {
    if (cleared) {
      this.forgetUnfinishedSignOut();

      return;
    }

    this.unrevokedRefreshToken = refreshToken;
    this.unfinishedSignOut.set(true);
  }

  private forgetRevokedToken(endings: number, revoked: boolean): void {
    if (revoked && endings === this.endings) {
      this.unrevokedRefreshToken = undefined;
    }
  }

  private forgetUnfinishedSignOut(): void {
    this.unrevokedRefreshToken = undefined;
    this.unfinishedSignOut.set(false);
  }

  endIfCurrent(generation: number): Promise<Outcome<void>> {
    if (!this.isCurrent(generation)) {
      return Promise.resolve(succeeded(undefined));
    }

    return this.end();
  }

  private async complete(
    attempt: number,
    endings: number,
    session: IssuedSession,
  ): Promise<Outcome<void>> {
    if (attempt !== this.attempts || endings !== this.endings) {
      return this.discard(session);
    }

    this.generation += 1;
    const generation = this.generation;
    this.forgetTokens();
    const tokens = this.tokensOf(session);
    this.tokens = tokens;
    const ownsSignIn = () => this.isCurrent(generation) && attempt === this.attempts;
    const owner = await this.saveSignIn(tokens, ownsSignIn);
    if (!ownsSignIn()) {
      return this.abandon(generation, session, owner);
    }

    if (owner === undefined) {
      this.generation += 1;
      this.forgetTokens();
      await this.api.logout(session.refreshToken);

      return failed(clientProblem(STORAGE_UNAVAILABLE));
    }

    this.forgetUnfinishedSignOut();
    this.authStatus.set('signedIn');

    return succeeded(undefined);
  }

  private saveSignIn(tokens: SessionTokens, owns: () => boolean): Promise<number | undefined> {
    return this.storage
      .run(async () => {
        if (!owns()) {
          return undefined;
        }

        await this.saveStore(tokens);
        if (owns()) {
          return this.storageOwner;
        }

        await this.clearStore();

        return undefined;
      })
      .catch(() => undefined);
  }

  private async abandon(
    generation: number,
    session: IssuedSession,
    owner: number | undefined,
  ): Promise<Outcome<void>> {
    if (this.isCurrent(generation)) {
      this.generation += 1;
      this.forgetTokens();
    }

    if (owner !== undefined) {
      await this.clearStorage(() => this.clearIfOwner(owner));
    }

    return this.discard(session);
  }

  private async discard(session: IssuedSession): Promise<Outcome<void>> {
    await this.api.logout(session.refreshToken);

    return failed(clientProblem(SIGN_IN_SUPERSEDED));
  }

  private refreshOnce(): Promise<void> {
    if (this.refreshing !== undefined) {
      return this.refreshing;
    }

    const refreshing = this.refresh().finally(() => {
      if (this.refreshing === refreshing) {
        this.refreshing = undefined;
      }
    });
    this.refreshing = refreshing;

    return refreshing;
  }

  private async refresh(): Promise<void> {
    const tokens = this.tokens;
    if (tokens === undefined) {
      return;
    }

    const generation = this.generation;
    const outcome = await this.api.refresh(tokens.refreshToken);
    if (!this.isCurrent(generation)) {
      return;
    }

    if (!outcome.ok) {
      await this.endIfRejected(generation, outcome.problem.code);

      return;
    }

    const renewed = this.tokensOf(outcome.value);
    this.tokens = renewed;
    this.tokensUnsaved = true;
    await this.saveUnsavedTokens();
  }

  private async saveUnsavedTokens(): Promise<void> {
    const tokens = this.tokens;
    if (!this.tokensUnsaved || tokens === undefined) {
      return;
    }

    const saved = await this.persist(tokens);
    if (saved && this.tokens === tokens) {
      this.tokensUnsaved = false;
    }
  }

  private forgetTokens(): void {
    this.tokens = undefined;
    this.refreshing = undefined;
    this.tokensUnsaved = false;
  }

  private async endIfRejected(generation: number, code: string): Promise<void> {
    if (!SESSION_ENDING_PROBLEMS.has(code)) {
      return;
    }

    await this.endIfCurrent(generation);
  }

  private persist(tokens: SessionTokens): Promise<boolean> {
    return this.storage
      .run(() => this.saveStore(tokens))
      .then(
        () => true,
        () => false,
      );
  }

  private bound(): BoundAccessToken | undefined {
    if (this.tokens === undefined) {
      return undefined;
    }

    return { accessToken: this.tokens.accessToken, generation: this.generation };
  }

  private expiresSoon(tokens: SessionTokens): boolean {
    return tokens.accessTokenExpiresAt - this.clock.now() <= REFRESH_AHEAD_MS;
  }

  private tokensOf(session: IssuedSession): SessionTokens {
    return {
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      accessTokenExpiresAt: this.clock.now() + session.expiresIn * 1000,
    };
  }
}
