import { describe, expect, it } from '@jest/globals';
import { CredentialManagerGoogleIdTokenProvider } from '../../../src/auth/google/credential-manager-google-id-token-provider';
import { googleCredentialModule } from '../../../modules/google-credential';
import { googleIdTokenProviderFor } from '../../../src/auth/google/google-id-token-providers';
import { GOOGLE_WEB_CLIENT_ID } from '../../support/fake-device';
import { fakeGoogleCredential } from '../../support/fake-google-credential';

const ANDROID_CLIENT = { kind: 'android', serverClientId: GOOGLE_WEB_CLIENT_ID } as const;

function provider(): CredentialManagerGoogleIdTokenProvider {
  return new CredentialManagerGoogleIdTokenProvider(ANDROID_CLIENT, googleCredentialModule());
}

describe('credential manager google id token provider', () => {
  it('asks Credential Manager with the web client id and the server nonce', async () => {
    fakeGoogleCredential.answer = { status: 'ok', idToken: 'issued-id-token' };

    const result = await provider().idTokenFor('server-nonce');

    expect(result).toEqual({ kind: 'idToken', idToken: 'issued-id-token' });
    expect(fakeGoogleCredential.requests).toEqual([
      { serverClientId: GOOGLE_WEB_CLIENT_ID, nonce: 'server-nonce' },
    ]);
  });

  it('answers cancelled when the reader dismisses the account picker', async () => {
    fakeGoogleCredential.answer = { status: 'cancelled' };

    expect(await provider().idTokenFor('nonce')).toEqual({ kind: 'cancelled' });
  });

  it.each([
    ['a failure', { status: 'failed', code: 'no_credential' }],
    ['an empty ID token', { status: 'ok', idToken: '' }],
    ['a rejection', new Error('native failure')],
  ] as const)('answers failed on %s', async (_case, answer) => {
    fakeGoogleCredential.answer = answer;

    expect(await provider().idTokenFor('nonce')).toEqual({ kind: 'failed' });
  });

  it('is unavailable without the web client id or the native module', async () => {
    const withoutClient = new CredentialManagerGoogleIdTokenProvider(
      undefined,
      googleCredentialModule(),
    );
    const withoutModule = new CredentialManagerGoogleIdTokenProvider(ANDROID_CLIENT, null);

    expect(withoutClient.isAvailable()).toBe(false);
    expect(withoutModule.isAvailable()).toBe(false);
    expect(await withoutClient.idTokenFor('nonce')).toEqual({ kind: 'failed' });
    expect(await withoutModule.idTokenFor('nonce')).toEqual({ kind: 'failed' });
    expect(fakeGoogleCredential.requests).toHaveLength(0);
  });

  it('finds the native module registered as GoogleCredential', () => {
    expect(googleCredentialModule()).not.toBeNull();

    fakeGoogleCredential.uninstall();

    expect(googleCredentialModule()).toBeNull();
  });

  it('is picked for the Android client and needs the native module', () => {
    expect(googleIdTokenProviderFor(ANDROID_CLIENT).isAvailable()).toBe(true);

    fakeGoogleCredential.uninstall();

    expect(googleIdTokenProviderFor(ANDROID_CLIENT).isAvailable()).toBe(false);
    expect(googleIdTokenProviderFor(undefined).isAvailable()).toBe(false);
  });
});
