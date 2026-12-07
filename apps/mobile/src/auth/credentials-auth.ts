import type { AuthApi, Credentials, IssuedSession } from './auth-api';
import type { EmailAuthentication } from './auth-services';
import type { Outcome } from './outcome';
import type { SignInAttempts } from './session-ports';

export class CredentialsAuth implements EmailAuthentication {
  private readonly api: Pick<AuthApi, 'register' | 'login'>;
  private readonly attempts: SignInAttempts;

  constructor(api: Pick<AuthApi, 'register' | 'login'>, attempts: SignInAttempts) {
    this.api = api;
    this.attempts = attempts;
  }

  register(credentials: Credentials): Promise<Outcome<void>> {
    return this.signInWith(() => this.api.register(credentials));
  }

  signIn(credentials: Credentials): Promise<Outcome<void>> {
    return this.signInWith(() => this.api.login(credentials));
  }

  private async signInWith(request: () => Promise<Outcome<IssuedSession>>): Promise<Outcome<void>> {
    const attempt = this.attempts.begin();
    const outcome = await request();
    if (!outcome.ok) {
      return outcome;
    }

    return attempt.complete(outcome.value);
  }
}
