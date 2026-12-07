import { afterEach, describe, expect, it } from '@jest/globals';
import appConfig, { appSchemes, resolveApiUrl, resolveGoogleIosClientId } from '../../app.config';
import { googleClientFor } from '../../src/config/google-client';

describe('api url', () => {
  it('defaults to the local api in development', () => {
    expect(resolveApiUrl({})).toBe('http://localhost:3000');
    expect(resolveApiUrl({ EAS_BUILD_PROFILE: 'development' })).toBe('http://localhost:3000');
  });

  it('uses the configured url in development', () => {
    expect(resolveApiUrl({ EXPO_PUBLIC_API_URL: 'http://192.168.1.20:3000' })).toBe(
      'http://192.168.1.20:3000',
    );
  });

  it('uses the configured https url in a release', () => {
    expect(
      resolveApiUrl({ APP_ENV: 'production', EXPO_PUBLIC_API_URL: 'https://api.example.test' }),
    ).toBe('https://api.example.test');
    expect(
      resolveApiUrl({
        EAS_BUILD_PROFILE: 'preview',
        EXPO_PUBLIC_API_URL: 'https://api.example.test',
      }),
    ).toBe('https://api.example.test');
  });

  it('refuses a release without an https url', () => {
    expect(() => resolveApiUrl({ APP_ENV: 'production' })).toThrow(/EXPO_PUBLIC_API_URL/);
    expect(() =>
      resolveApiUrl({ EAS_BUILD_PROFILE: 'production', EXPO_PUBLIC_API_URL: 'http://api.test' }),
    ).toThrow(/https/);
    expect(() =>
      resolveApiUrl({ EAS_BUILD_PROFILE: 'production', EXPO_PUBLIC_API_URL: 'not a url' }),
    ).toThrow(/https/);
  });
});

describe('google client id', () => {
  const IOS = '1234-ios.apps.googleusercontent.com';
  const REDIRECT_SCHEME = 'com.googleusercontent.apps.1234-ios';
  const IOS_APP = { platform: 'ios', version: '1.0.0' } as const;
  const configured = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;

  afterEach(() => {
    if (configured === undefined) {
      delete process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;

      return;
    }

    process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID = configured;
  });

  it('reads the iOS client id and leaves out a blank one', () => {
    expect(resolveGoogleIosClientId({ EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: ` ${IOS} ` })).toBe(IOS);
    expect(resolveGoogleIosClientId({ EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: ' ' })).toBeUndefined();
    expect(resolveGoogleIosClientId({})).toBeUndefined();
  });

  it('refuses a value that is no Google client id', () => {
    expect(() => resolveGoogleIosClientId({ EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: 'abc' })).toThrow(
      /googleusercontent/,
    );
  });

  it('registers the app scheme and the redirect scheme of the client id', () => {
    expect(appSchemes(undefined)).toEqual(['readmore']);
    expect(appSchemes(IOS)).toEqual(['readmore', 'com.googleusercontent.apps.1234-ios']);
  });

  it('passes the client id and its redirect scheme to the app', () => {
    process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID = IOS;

    const { extra } = appConfig();

    expect(extra).toMatchObject({
      googleIosClientId: IOS,
      googleIosRedirectScheme: REDIRECT_SCHEME,
    });
    expect(googleClientFor(IOS_APP, extra)).toEqual({
      clientId: IOS,
      redirectScheme: REDIRECT_SCHEME,
    });
  });

  it('offers Google only on iOS', () => {
    const extra = { googleIosClientId: IOS, googleIosRedirectScheme: REDIRECT_SCHEME };

    expect(googleClientFor({ platform: 'android', version: '1.0.0' }, extra)).toBeUndefined();
    expect(googleClientFor(undefined, extra)).toBeUndefined();
    expect(googleClientFor(IOS_APP, {})).toBeUndefined();
    expect(googleClientFor(IOS_APP, undefined)).toBeUndefined();
  });
});
