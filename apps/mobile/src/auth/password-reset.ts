import type { AuthApi } from './auth-api';
import type { PasswordRecovery } from './auth-services';
import { succeeded, type Outcome } from './outcome';
import type { SessionEnding } from './session-ports';

type PasswordResetApi = Pick<AuthApi, 'requestPasswordReset' | 'confirmPasswordReset'>;

export class PasswordReset implements PasswordRecovery {
  private readonly api: PasswordResetApi;
  private readonly sessions: SessionEnding;

  constructor(api: PasswordResetApi, sessions: SessionEnding) {
    this.api = api;
    this.sessions = sessions;
  }

  request(email: string): Promise<Outcome<void>> {
    return this.api.requestPasswordReset(email);
  }

  async complete(token: string, password: string): Promise<Outcome<void>> {
    const outcome = await this.api.confirmPasswordReset(token, password);
    if (!outcome.ok) {
      return outcome;
    }

    await this.sessions.end();

    return succeeded(undefined);
  }
}
