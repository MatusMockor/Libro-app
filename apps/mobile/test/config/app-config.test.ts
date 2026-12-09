import { describe, expect, it } from '@jest/globals';
import {
  appConfigFor,
  appSchemes,
  resolveApiUrl,
  resolveGoogleIosClientId,
  resolveGoogleWebClientId,
} from '../../app.config';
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
  const WEB = '1234-web.apps.googleusercontent.com';
  const IOS_APP = { platform: 'ios', version: '1.0.0' } as const;
  const ANDROID_APP = { platform: 'android', version: '1.0.0' } as const;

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
    const { extra } = appConfigFor({ EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: IOS });

    expect(extra).toMatchObject({
      googleIosClientId: IOS,
      googleIosRedirectScheme: REDIRECT_SCHEME,
    });
    expect(googleClientFor(IOS_APP, extra)).toEqual({
      kind: 'ios',
      clientId: IOS,
      redirectScheme: REDIRECT_SCHEME,
    });
  });

  it('offers the iOS client only with its id and redirect scheme', () => {
    const extra = { googleIosClientId: IOS, googleIosRedirectScheme: REDIRECT_SCHEME };

    expect(googleClientFor(ANDROID_APP, extra)).toBeUndefined();
    expect(googleClientFor(undefined, extra)).toBeUndefined();
    expect(googleClientFor(IOS_APP, { googleIosClientId: IOS })).toBeUndefined();
    expect(googleClientFor(IOS_APP, {})).toBeUndefined();
    expect(googleClientFor(IOS_APP, undefined)).toBeUndefined();
  });

  it('reads the web client id and leaves out a blank one', () => {
    expect(resolveGoogleWebClientId({ EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: ` ${WEB} ` })).toBe(WEB);
    expect(resolveGoogleWebClientId({ EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: ' ' })).toBeUndefined();
    expect(resolveGoogleWebClientId({})).toBeUndefined();
    expect(() => resolveGoogleWebClientId({ EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: 'abc' })).toThrow(
      /EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID/,
    );
  });

  it('passes the web client id to the app and offers it as the Android server client id', () => {
    const { extra } = appConfigFor({ EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: WEB });

    expect(extra).toMatchObject({ googleWebClientId: WEB });
    expect(extra).not.toHaveProperty('googleIosClientId');
    expect(googleClientFor(ANDROID_APP, extra)).toEqual({ kind: 'android', serverClientId: WEB });
    expect(googleClientFor(IOS_APP, extra)).toBeUndefined();
  });

  it('offers no Android client without the web client id', () => {
    const extra = { googleIosClientId: IOS, googleIosRedirectScheme: REDIRECT_SCHEME };

    expect(googleClientFor(ANDROID_APP, extra)).toBeUndefined();
    expect(googleClientFor(ANDROID_APP, undefined)).toBeUndefined();
  });

  it('names the Android package', () => {
    expect(appConfigFor({}).android?.package).toBe('sk.libro.readmore');
  });
});
