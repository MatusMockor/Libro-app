import type { AuthApi } from './auth-api';
import type { PasswordRecovery, PasswordResetCompletion } from './auth-services';
import { succeeded, type Outcome } from './outcome';
import type { SessionGenerations } from './session-ports';

type PasswordResetApi = Pick<AuthApi, 'requestPasswordReset' | 'confirmPasswordReset'>;

export class PasswordReset implements PasswordRecovery {
  private readonly api: PasswordResetApi;
  private readonly sessions: SessionGenerations;

  constructor(api: PasswordResetApi, sessions: SessionGenerations) {
    this.api = api;
    this.sessions = sessions;
  }

  request(email: string): Promise<Outcome<void>> {
    return this.api.requestPasswordReset(email);
  }

  async complete(token: string, password: string): Promise<Outcome<PasswordResetCompletion>> {
    const generation = this.sessions.currentGeneration();
    const outcome = await this.api.confirmPasswordReset(token, password);
    if (!outcome.ok) {
      return outcome;
    }

    if (!this.sessions.isCurrent(generation)) {
      return succeeded({ localSignOut: 'skipped' });
    }

    const ended = await this.sessions.endIfCurrent(generation);

    return succeeded({ localSignOut: ended.ok ? 'done' : 'failed' });
  }
}
