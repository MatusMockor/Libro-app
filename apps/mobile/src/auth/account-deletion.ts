import { SESSION_CHANGED } from '../api';
import type { AccountApi, AccountDeletionConfirmation } from './auth-api';
import type { AccountRemoval } from './auth-services';
import type { FreshGoogleIdTokens } from './google/google-auth';
import { clientProblem, failed, succeeded, type Outcome } from './outcome';
import type { SessionGenerations } from './session-ports';

export class AccountDeletion implements AccountRemoval {
  private readonly api: AccountApi;
  private readonly google: FreshGoogleIdTokens;
  private readonly sessions: SessionGenerations;

  constructor(api: AccountApi, google: FreshGoogleIdTokens, sessions: SessionGenerations) {
    this.api = api;
    this.google = google;
    this.sessions = sessions;
  }

  canConfirmWithGoogle(): boolean {
    return this.google.isAvailable();
  }

  confirmWithPassword(password: string): Promise<Outcome<void>> {
    return this.delete(this.sessions.currentGeneration(), { password });
  }

  async confirmWithGoogle(): Promise<Outcome<void>> {
    const generation = this.sessions.currentGeneration();
    const idToken = await this.google.freshIdToken();
    if (!idToken.ok) {
      return idToken;
    }

    if (!this.sessions.isCurrent(generation)) {
      return failed(clientProblem(SESSION_CHANGED));
    }

    return this.delete(generation, { provider: 'google', idToken: idToken.value });
  }

  private async delete(
    generation: number,
    confirmation: AccountDeletionConfirmation,
  ): Promise<Outcome<void>> {
    const outcome = await this.api.deleteAccount(confirmation);
    if (!outcome.ok) {
      return outcome;
    }

    await this.sessions.endIfCurrent(generation);

    return succeeded(undefined);
  }
}
