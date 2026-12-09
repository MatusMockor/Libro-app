import type {
  NativeGoogleCredential,
  NativeGoogleCredentialResult,
} from '../../modules/google-credential';

const REGISTERED_NAME = 'GoogleCredential';

export interface GoogleCredentialRequest {
  readonly serverClientId: string;
  readonly nonce: string;
}

const ISSUED: NativeGoogleCredentialResult = { status: 'ok', idToken: 'google-id-token' };

export class FakeGoogleCredential {
  answer: NativeGoogleCredentialResult | Error = ISSUED;
  readonly requests: GoogleCredentialRequest[] = [];

  readonly nativeModule: NativeGoogleCredential = {
    getIdToken: (serverClientId, nonce) => this.getIdToken(serverClientId, nonce),
  };

  install(): void {
    globalThis.expo.modules[REGISTERED_NAME] = this.nativeModule;
  }

  uninstall(): void {
    Reflect.deleteProperty(globalThis.expo.modules, REGISTERED_NAME);
  }

  reset(): void {
    this.answer = ISSUED;
    this.requests.length = 0;
    this.install();
  }

  private getIdToken(serverClientId: string, nonce: string): Promise<NativeGoogleCredentialResult> {
    this.requests.push({ serverClientId, nonce });
    if (this.answer instanceof Error) {
      return Promise.reject(this.answer);
    }

    return Promise.resolve(this.answer);
  }
}

export const fakeGoogleCredential = new FakeGoogleCredential();
