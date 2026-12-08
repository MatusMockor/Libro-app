import { describe, expect, it } from '@jest/globals';
import { ExpoGoogleIdTokenProvider } from '../../../src/auth/google/expo-google-id-token-provider';
import { problem } from '../../support/fake-api';
import {
  fakeApi,
  fakeBrowser,
  GOOGLE_IOS_CLIENT_ID,
  GOOGLE_REDIRECT_SCHEME,
  GOOGLE_REDIRECT_URI,
  GOOGLE_TOKEN_ENDPOINT,
} from '../../support/fake-device';
import { sha256 } from '../../support/sha256';
import { googleIssuesIdToken } from '../../support/test-app';

const GOOGLE_CLIENT = {
  kind: 'ios',
  clientId: GOOGLE_IOS_CLIENT_ID,
  redirectScheme: GOOGLE_REDIRECT_SCHEME,
} as const;

describe('expo google id token provider', () => {
  it('asks Google with the nonce, PKCE and the redirect uri and exchanges the code', async () => {
    googleIssuesIdToken(fakeApi(), 'issued-id-token');
    const provider = new ExpoGoogleIdTokenProvider(GOOGLE_CLIENT);

    const result = await provider.idTokenFor('server-nonce');

    expect(result).toEqual({ kind: 'idToken', idToken: 'issued-id-token' });
    const [opened] = fakeBrowser.opened;
    const authorization = opened?.url;
    expect(`${authorization?.origin ?? ''}${authorization?.pathname ?? ''}`).toBe(
      'https://accounts.google.com/o/oauth2/v2/auth',
    );
    expect(opened?.redirectUri).toBe(GOOGLE_REDIRECT_URI);
    expect(Object.fromEntries(authorization?.searchParams ?? [])).toMatchObject({
      client_id: GOOGLE_IOS_CLIENT_ID,
      redirect_uri: GOOGLE_REDIRECT_URI,
      response_type: 'code',
      scope: 'openid email profile',
      nonce: 'server-nonce',
      code_challenge_method: 'S256',
    });

    const [exchange] = fakeApi().requestsTo('POST', GOOGLE_TOKEN_ENDPOINT);
    const form = new URLSearchParams(await exchange?.text());
    expect(form.get('grant_type')).toBe('authorization_code');
    expect(form.get('code')).toBe(fakeBrowser.code);
    expect(form.get('client_id')).toBe(GOOGLE_IOS_CLIENT_ID);
    expect(form.get('redirect_uri')).toBe(GOOGLE_REDIRECT_URI);
    expect(await sha256(form.get('code_verifier') ?? '', 'base64url')).toBe(
      authorization?.searchParams.get('code_challenge'),
    );
  });

  it('answers cancelled when the reader closes the browser', async () => {
    fakeBrowser.answer = 'cancel';

    const result = await new ExpoGoogleIdTokenProvider(GOOGLE_CLIENT).idTokenFor('nonce');

    expect(result).toEqual({ kind: 'cancelled' });
    expect(fakeApi().requestsTo('POST', GOOGLE_TOKEN_ENDPOINT)).toHaveLength(0);
  });

  it('answers failed when Google refuses the code', async () => {
    fakeApi().on('POST', GOOGLE_TOKEN_ENDPOINT, () => problem(400, 'invalid_grant'));

    const result = await new ExpoGoogleIdTokenProvider(GOOGLE_CLIENT).idTokenFor('nonce');

    expect(result).toEqual({ kind: 'failed' });
  });

  it('is unavailable without a client id', async () => {
    const provider = new ExpoGoogleIdTokenProvider(undefined);

    expect(provider.isAvailable()).toBe(false);
    expect(await provider.idTokenFor('nonce')).toEqual({ kind: 'failed' });
    expect(fakeBrowser.opened).toHaveLength(0);
  });
});
