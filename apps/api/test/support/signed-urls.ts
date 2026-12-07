import { expect } from 'vitest';
import { MEDIA_URL_TTL_SECONDS } from '../../src/modules/media/domain/media-limits.js';

const SIGNATURE_PARAMS = ['expires', 'signature'] as const;
const URLS_EXPIRE_AT = 'urlsExpireAt';
const SIGNED_EXPIRY = 'signed';
const MILLISECONDS_PER_SECOND = 1000;

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function signedUrlOf(value: string): URL | undefined {
  if (!URL.canParse(value)) {
    return undefined;
  }
  const url = new URL(value);
  if (!SIGNATURE_PARAMS.every((param) => url.searchParams.has(param))) {
    return undefined;
  }

  return url;
}

function unsigned(value: string): string {
  const url = signedUrlOf(value);
  if (url === undefined) {
    return value;
  }
  SIGNATURE_PARAMS.forEach((param) => {
    url.searchParams.delete(param);
  });

  return url.toString();
}

export function withoutUrlSignatures(value: unknown): Json {
  if (typeof value === 'string') {
    return unsigned(value);
  }
  if (Array.isArray(value)) {
    return value.map(withoutUrlSignatures);
  }
  if (isRecord(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, nested]) => [
        key,
        key === URLS_EXPIRE_AT && typeof nested === 'string'
          ? SIGNED_EXPIRY
          : withoutUrlSignatures(nested),
      ]),
    );
  }

  return value as Json;
}

function signedUrlsIn(value: unknown): URL[] {
  if (typeof value === 'string') {
    const url = signedUrlOf(value);

    return url === undefined ? [] : [url];
  }
  if (Array.isArray(value)) {
    return value.flatMap(signedUrlsIn);
  }
  if (isRecord(value)) {
    return Object.values(value).flatMap(signedUrlsIn);
  }

  return [];
}

function urlExpiriesIn(value: unknown): { expiresAt: string; urls: URL[] }[] {
  if (Array.isArray(value)) {
    return value.flatMap(urlExpiriesIn);
  }
  if (!isRecord(value)) {
    return [];
  }
  const nested = Object.values(value).flatMap(urlExpiriesIn);
  const expiresAt = value[URLS_EXPIRE_AT];
  if (typeof expiresAt !== 'string') {
    return nested;
  }

  return [{ expiresAt, urls: signedUrlsIn(value) }, ...nested];
}

function epochSeconds(milliseconds: number): number {
  return Math.floor(milliseconds / MILLISECONDS_PER_SECOND);
}

export function expectFreshUrlSignatures(value: unknown, signedNotBefore: number): void {
  const expiries = urlExpiriesIn(value);
  const earliest = epochSeconds(signedNotBefore) + MEDIA_URL_TTL_SECONDS;
  const latest = epochSeconds(Date.now()) + MEDIA_URL_TTL_SECONDS;

  expect(expiries.length, 'signed media in the answer').toBeGreaterThan(0);
  expiries.forEach(({ expiresAt, urls }) => {
    const seconds = Date.parse(expiresAt) / MILLISECONDS_PER_SECOND;

    expect(seconds, `urlsExpireAt ${expiresAt}`).toBeGreaterThanOrEqual(earliest);
    expect(seconds, `urlsExpireAt ${expiresAt}`).toBeLessThanOrEqual(latest);
    expect(urls.length, `signed URLs expiring at ${expiresAt}`).toBeGreaterThan(0);
    urls.forEach((url) => {
      expect(url.searchParams.get('expires'), url.pathname).toBe(String(seconds));
      expect(url.searchParams.get('signature'), url.pathname).toMatch(/^[\w-]+$/);
    });
  });
}
