import { describe, expect, it } from '@jest/globals';
import { resolveApiUrl } from '../../app.config';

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
