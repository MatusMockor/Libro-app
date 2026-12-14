import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { configModuleOptions } from '../src/config/config-module.options.js';
import { envFilePaths, WORKSPACE_ROOT } from '../src/config/env-file-paths.js';
import { envSchema, type Env } from '../src/config/env.schema.js';
import { loadEnv } from '../src/config/load-env.js';
import {
  LOCAL_DEV_JWT_ACCESS_SECRET,
  LOCAL_DEV_MEDIA_URL_SIGNING_SECRET,
  NON_SECRET_JWT_ACCESS_SECRETS,
  NON_SECRET_MEDIA_URL_SIGNING_SECRETS,
  TEST_JWT_ACCESS_SECRET,
  TEST_MEDIA_URL_SIGNING_SECRET,
} from '../src/config/non-secret-values.js';
import { AppVersion } from '../src/shared/app-version.js';

const DATABASE_URL = 'postgresql://libro_app@127.0.0.1:5433/libro_app';
const JWT_ACCESS_SECRET = 'a-config-test-secret-of-at-least-32-chars';
const MEDIA_URL_SIGNING_SECRET = 'a-config-test-media-secret-of-32-chars';
const REQUIRED_ENV = { DATABASE_URL, JWT_ACCESS_SECRET, MEDIA_URL_SIGNING_SECRET };
const SMTP_ENV = {
  EMAIL_DRIVER: 'smtp',
  SMTP_HOST: 'smtp.example.test',
  EMAIL_FROM: 'noreply@readmore.example.test',
};

describe('config validation', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('refuses to start with an invalid environment and names every broken variable', async () => {
    vi.stubEnv('NODE_ENV', 'staging');
    vi.stubEnv('PORT', 'not-a-port');
    vi.stubEnv('DATABASE_URL', 'mysql://root@localhost/libro');

    const loading = ConfigModule.forRoot(configModuleOptions([]));

    await expect(loading).rejects.toThrow(
      [
        'Config validation error: NODE_ENV: must be one of: development, test, production',
        'PORT: must be a number',
        'DATABASE_URL: must be a postgres:// or postgresql:// connection URL',
      ].join('\n'),
    );
  });

  it('reports a missing DATABASE_URL as required', async () => {
    vi.stubEnv('DATABASE_URL', undefined);

    await expect(ConfigModule.forRoot(configModuleOptions([]))).rejects.toThrow(
      'Config validation error: DATABASE_URL: is required',
    );
  });

  it('rejects a port outside the valid range', () => {
    const result = envSchema.safeParse({ ...REQUIRED_ENV, PORT: '70000' });

    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.message)).toEqual([
      'must be between 1 and 65535',
    ]);
  });

  it('refuses to start with a minimum app version that is not MAJOR.MINOR.PATCH', async () => {
    vi.stubEnv('MIN_APP_VERSION_IOS', 'v1.4.0');
    vi.stubEnv('MIN_APP_VERSION_ANDROID', '1.4');

    await expect(ConfigModule.forRoot(configModuleOptions([]))).rejects.toThrow(
      [
        'Config validation error: MIN_APP_VERSION_IOS: must be a version like 1.4.0',
        'MIN_APP_VERSION_ANDROID: must be a version like 1.4.0',
      ].join('\n'),
    );
  });

  it('parses the minimum app versions', () => {
    const env = envSchema.parse({
      ...REQUIRED_ENV,
      MIN_APP_VERSION_IOS: '2.1.0',
      MIN_APP_VERSION_ANDROID: '1.10.3',
    });

    expect(env.MIN_APP_VERSION_IOS.toString()).toBe('2.1.0');
    expect(env.MIN_APP_VERSION_ANDROID.toString()).toBe('1.10.3');
  });

  it('refuses to start without a JWT_ACCESS_SECRET', async () => {
    vi.stubEnv('JWT_ACCESS_SECRET', undefined);

    await expect(ConfigModule.forRoot(configModuleOptions([]))).rejects.toThrow(
      'Config validation error: JWT_ACCESS_SECRET: is required',
    );
  });

  it('refuses a JWT_ACCESS_SECRET shorter than 32 characters', () => {
    const result = envSchema.safeParse({ ...REQUIRED_ENV, JWT_ACCESS_SECRET: 'x'.repeat(31) });

    expect(result.error?.issues.map(({ path, message }) => ({ path, message }))).toEqual([
      { path: ['JWT_ACCESS_SECRET'], message: 'must be at least 32 characters' },
    ]);
  });

  it('refuses a whitespace-only JWT_ACCESS_SECRET', () => {
    const result = envSchema.safeParse({ ...REQUIRED_ENV, JWT_ACCESS_SECRET: ' '.repeat(40) });

    expect(result.error?.issues.map(({ path, message }) => ({ path, message }))).toEqual([
      { path: ['JWT_ACCESS_SECRET'], message: 'must not be blank' },
    ]);
  });

  it.for([
    { name: 'the local development secret', secret: LOCAL_DEV_JWT_ACCESS_SECRET },
    { name: 'the test secret', secret: TEST_JWT_ACCESS_SECRET },
  ])('refuses to start in production with $name', async ({ secret }) => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('JWT_ACCESS_SECRET', secret);

    await expect(ConfigModule.forRoot(configModuleOptions([]))).rejects.toThrow(
      'Config validation error: JWT_ACCESS_SECRET: must not be the development value in production',
    );
  });

  it('accepts a strong JWT_ACCESS_SECRET in production', () => {
    const result = envSchema.safeParse({
      ...REQUIRED_ENV,
      ...SMTP_ENV,
      NODE_ENV: 'production',
      JWT_ACCESS_SECRET: 'kq3V9x-production-grade-secret-7Hd2LmZp0Rw',
    });

    expect(result.success).toBe(true);
  });

  it('accepts the local development secret outside production', () => {
    const result = envSchema.safeParse({
      ...REQUIRED_ENV,
      NODE_ENV: 'development',
      JWT_ACCESS_SECRET: LOCAL_DEV_JWT_ACCESS_SECRET,
    });

    expect(result.success).toBe(true);
  });

  it('lists the JWT_ACCESS_SECRET of .env.example as a non-secret value', async () => {
    const example = await readFile(resolve(WORKSPACE_ROOT, '.env.example'), 'utf8');
    const value = /^JWT_ACCESS_SECRET=(.*)$/m.exec(example)?.[1];

    expect(value).toBe(LOCAL_DEV_JWT_ACCESS_SECRET);
    expect(NON_SECRET_JWT_ACCESS_SECRETS).toContain(value);
  });

  it.for([
    { value: '1', trusted: 1 },
    { value: '0', trusted: 0 },
    { value: ' 2 ', trusted: 2 },
    { value: '10.0.0.1', trusted: ['10.0.0.1'] },
    {
      value: 'loopback, 10.0.0.0/8, fd00::/8, 2001:db8::1, uniquelocal,linklocal',
      trusted: ['loopback', '10.0.0.0/8', 'fd00::/8', '2001:db8::1', 'uniquelocal', 'linklocal'],
    },
  ])('parses TRUST_PROXY $value', ({ value, trusted }) => {
    const env = envSchema.parse({ ...REQUIRED_ENV, TRUST_PROXY: value });

    expect(env.TRUST_PROXY).toEqual(trusted);
  });

  it.for(['', '   '])('treats TRUST_PROXY %j as not configured', (value) => {
    const env = envSchema.parse({ ...REQUIRED_ENV, TRUST_PROXY: value });

    expect(env.TRUST_PROXY).toBe(0);
  });

  it('keeps an empty TRUST_PROXY switched off in the config service', async () => {
    vi.stubEnv('TRUST_PROXY', '');

    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule.forRoot(configModuleOptions([]))],
    }).compile();

    expect(moduleRef.get<ConfigService<Env, true>>(ConfigService).get('TRUST_PROXY')).toBe(0);
  });

  it.for([
    'true',
    'false',
    '*',
    'all',
    '-1',
    '1.5',
    '10.0.0.0/0',
    '10.0.0.0/33',
    'fd00::/129',
    '10.0.0.1/8/8',
    '10.0.0.256',
    'loopback,',
    'loopback, proxy.example.test',
    '9'.repeat(400),
    '9007199254740993',
  ])('refuses TRUST_PROXY %j', (value) => {
    const result = envSchema.safeParse({ ...REQUIRED_ENV, TRUST_PROXY: value });

    expect(result.error?.issues.map(({ path, message }) => ({ path, message }))).toEqual([
      {
        path: ['TRUST_PROXY'],
        message:
          'must be a hop count or a comma-separated list of IP addresses, CIDR ranges, loopback, linklocal or uniquelocal',
      },
    ]);
  });

  it('refuses to start with an unrestricted TRUST_PROXY', async () => {
    vi.stubEnv('TRUST_PROXY', 'true');

    await expect(ConfigModule.forRoot(configModuleOptions([]))).rejects.toThrow(
      'Config validation error: TRUST_PROXY: must be a hop count or a comma-separated list',
    );
  });

  it('refuses a rate limit that is not a positive integer', () => {
    const result = envSchema.safeParse({
      ...REQUIRED_ENV,
      AUTH_RATE_LIMIT_MAX: '0',
      AUTH_RATE_LIMIT_WINDOW_SECONDS: 'a minute',
    });

    expect(result.error?.issues.map(({ path, message }) => ({ path, message }))).toEqual([
      { path: ['AUTH_RATE_LIMIT_MAX'], message: 'must be at least 1' },
      { path: ['AUTH_RATE_LIMIT_WINDOW_SECONDS'], message: 'must be a number' },
    ]);
  });

  it('applies defaults for optional variables', () => {
    const env = envSchema.parse(REQUIRED_ENV);

    expect(env).toEqual({
      NODE_ENV: 'development',
      PORT: 3000,
      DATABASE_URL,
      MIN_APP_VERSION_IOS: AppVersion.parse('0.0.0'),
      MIN_APP_VERSION_ANDROID: AppVersion.parse('0.0.0'),
      JWT_ACCESS_SECRET,
      AUTH_RATE_LIMIT_MAX: 10,
      AUTH_RATE_LIMIT_WINDOW_SECONDS: 60,
      TRUST_PROXY: 0,
      GOOGLE_CLIENT_IDS: [],
      MEDIA_STORAGE_DRIVER: 'local',
      MEDIA_LOCAL_ROOT: './storage/media',
      MEDIA_URL_SIGNING_SECRET,
      PUBLIC_API_URL: 'http://localhost:3000',
      MEDIA_UPLOAD_CONCURRENCY: 4,
      EMAIL_DRIVER: 'log',
      EMAIL_FROM: undefined,
      SMTP_HOST: undefined,
      SMTP_PORT: 587,
      SMTP_SECURE: false,
      SMTP_ALLOW_INSECURE: false,
      SMTP_USER: undefined,
      SMTP_PASSWORD: undefined,
      PASSWORD_RESET_URL: 'readmore://reset-password?token={token}',
      ISBN_LOOKUP_SOURCES: [],
      CATALOGUE_LANGUAGES: ['sk', 'cs', 'en'],
      OPEN_LIBRARY_CONTACT: undefined,
      OPEN_LIBRARY_MIN_REQUEST_INTERVAL_MS: 1000,
      OPEN_LIBRARY_LOOKUP_TIMEOUT_MS: 10000,
    });
  });

  it('parses the catalogue source settings', () => {
    const env = envSchema.parse({
      ...REQUIRED_ENV,
      ISBN_LOOKUP_SOURCES: ' open_library, ,open_library',
      CATALOGUE_LANGUAGES: ' SK, uk ,sk',
      OPEN_LIBRARY_CONTACT: ' books@readmore.example.test ',
      OPEN_LIBRARY_MIN_REQUEST_INTERVAL_MS: '0',
      OPEN_LIBRARY_LOOKUP_TIMEOUT_MS: '2500',
    });

    expect(env).toMatchObject({
      ISBN_LOOKUP_SOURCES: ['open_library'],
      CATALOGUE_LANGUAGES: ['sk', 'uk'],
      OPEN_LIBRARY_CONTACT: 'books@readmore.example.test',
      OPEN_LIBRARY_MIN_REQUEST_INTERVAL_MS: 0,
      OPEN_LIBRARY_LOOKUP_TIMEOUT_MS: 2500,
    });
  });

  it('turns the ISBN lookup off with a blank source list', () => {
    expect(envSchema.parse({ ...REQUIRED_ENV, ISBN_LOOKUP_SOURCES: ' , ' })).toMatchObject({
      ISBN_LOOKUP_SOURCES: [],
    });
  });

  it('requires OPEN_LIBRARY_CONTACT when the lookup asks Open Library', () => {
    const result = envSchema.safeParse({ ...REQUIRED_ENV, ISBN_LOOKUP_SOURCES: 'open_library' });

    expect(result.error?.issues).toEqual([
      expect.objectContaining({
        path: ['OPEN_LIBRARY_CONTACT'],
        message: 'is required when ISBN_LOOKUP_SOURCES lists open_library',
      }),
    ]);
  });

  it.for([
    {
      key: 'ISBN_LOOKUP_SOURCES',
      value: 'open_library,google_books',
      path: ['ISBN_LOOKUP_SOURCES', 1],
      message: 'must list only: open_library',
    },
    {
      key: 'CATALOGUE_LANGUAGES',
      value: 'slo',
      path: ['CATALOGUE_LANGUAGES', 0],
      message: 'must be a comma-separated list of supported ISO 639-1 codes like sk,cs,en',
    },
    {
      key: 'CATALOGUE_LANGUAGES',
      value: 'sk,xx',
      path: ['CATALOGUE_LANGUAGES', 1],
      message: 'must be a comma-separated list of supported ISO 639-1 codes like sk,cs,en',
    },
    {
      key: 'CATALOGUE_LANGUAGES',
      value: ',',
      path: ['CATALOGUE_LANGUAGES'],
      message: 'must be a comma-separated list of supported ISO 639-1 codes like sk,cs,en',
    },
    {
      key: 'OPEN_LIBRARY_MIN_REQUEST_INTERVAL_MS',
      value: '-1',
      path: ['OPEN_LIBRARY_MIN_REQUEST_INTERVAL_MS'],
      message: 'must be at least 0',
    },
    {
      key: 'OPEN_LIBRARY_LOOKUP_TIMEOUT_MS',
      value: '0',
      path: ['OPEN_LIBRARY_LOOKUP_TIMEOUT_MS'],
      message: 'must be at least 1',
    },
  ])('refuses the catalogue setting $key $value', ({ key, value, path, message }) => {
    const result = envSchema.safeParse({ ...REQUIRED_ENV, [key]: value });

    expect(result.error?.issues.map(({ path: at, message: text }) => ({ at, text }))).toEqual([
      { at: path, text: message },
    ]);
  });

  it('parses the SMTP configuration', () => {
    const env = envSchema.parse({
      ...REQUIRED_ENV,
      ...SMTP_ENV,
      SMTP_PORT: '465',
      SMTP_SECURE: 'true',
      SMTP_USER: ' libro ',
      SMTP_PASSWORD: 'smtp-password',
    });

    expect(env).toMatchObject({
      EMAIL_DRIVER: 'smtp',
      SMTP_HOST: 'smtp.example.test',
      SMTP_PORT: 465,
      SMTP_SECURE: true,
      SMTP_USER: 'libro',
      SMTP_PASSWORD: 'smtp-password',
      EMAIL_FROM: 'noreply@readmore.example.test',
    });
  });

  it('requires the SMTP host and sender for the smtp driver', () => {
    const result = envSchema.safeParse({
      ...REQUIRED_ENV,
      EMAIL_DRIVER: 'smtp',
      SMTP_HOST: '  ',
      SMTP_USER: 'libro',
    });

    expect(result.error?.issues.map(({ path, message }) => ({ path, message }))).toEqual([
      { path: ['SMTP_HOST'], message: 'is required when EMAIL_DRIVER is smtp' },
      { path: ['EMAIL_FROM'], message: 'is required when EMAIL_DRIVER is smtp' },
      { path: ['SMTP_PASSWORD'], message: 'is required when EMAIL_DRIVER is smtp' },
    ]);
  });

  it.for([
    { key: 'EMAIL_DRIVER', value: 'sendgrid', message: 'must be one of: smtp, log' },
    { key: 'EMAIL_FROM', value: 'read more', message: 'must be an email address' },
    { key: 'SMTP_PORT', value: '0', message: 'must be between 1 and 65535' },
    { key: 'SMTP_SECURE', value: 'yes', message: 'must be true or false' },
    {
      key: 'PASSWORD_RESET_URL',
      value: 'https://readmore.example.test/reset',
      message: 'must be a URL containing {token}',
    },
    { key: 'PASSWORD_RESET_URL', value: '{token}', message: 'must be a URL containing {token}' },
  ])('refuses the $key $value', ({ key, value, message }) => {
    const result = envSchema.safeParse({ ...REQUIRED_ENV, [key]: value });

    expect(result.error?.issues.map(({ path, message: text }) => ({ path, text }))).toEqual([
      { path: [key], text: message },
    ]);
  });

  it('accepts a PASSWORD_RESET_URL with an https link', () => {
    const url = 'https://readmore.example.test/reset-password?token={token}';

    expect(envSchema.parse({ ...REQUIRED_ENV, PASSWORD_RESET_URL: url }).PASSWORD_RESET_URL).toBe(
      url,
    );
  });

  it('refuses to start in production with an unencrypted SMTP connection allowed', () => {
    const result = envSchema.safeParse({
      ...REQUIRED_ENV,
      ...SMTP_ENV,
      NODE_ENV: 'production',
      JWT_ACCESS_SECRET: 'kq3V9x-production-grade-secret-7Hd2LmZp0Rw',
      MEDIA_URL_SIGNING_SECRET: 'Zr8pQ2-production-media-secret-Lw4Hc9Vt1Nb',
      SMTP_ALLOW_INSECURE: 'true',
    });

    expect(result.error?.issues.map(({ path, message }) => ({ path, message }))).toEqual([
      { path: ['SMTP_ALLOW_INSECURE'], message: 'must not be true in production' },
    ]);
  });

  it('allows an unencrypted SMTP connection outside production', () => {
    const env = envSchema.parse({ ...REQUIRED_ENV, ...SMTP_ENV, SMTP_ALLOW_INSECURE: 'true' });

    expect(env.SMTP_ALLOW_INSECURE).toBe(true);
  });

  it('refuses to start in production without the smtp email driver', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('JWT_ACCESS_SECRET', 'kq3V9x-production-grade-secret-7Hd2LmZp0Rw');
    vi.stubEnv('MEDIA_URL_SIGNING_SECRET', 'Zr8pQ2-production-media-secret-Lw4Hc9Vt1Nb');
    vi.stubEnv('EMAIL_DRIVER', 'log');

    await expect(ConfigModule.forRoot(configModuleOptions([]))).rejects.toThrow(
      'Config validation error: EMAIL_DRIVER: must be smtp in production',
    );
  });

  it('parses GOOGLE_CLIENT_IDS as a trimmed list without blanks or duplicates', () => {
    const env = envSchema.parse({
      ...REQUIRED_ENV,
      GOOGLE_CLIENT_IDS: ' ios.apps.example , ,android.apps.example,ios.apps.example, ',
    });

    expect(env.GOOGLE_CLIENT_IDS).toEqual(['ios.apps.example', 'android.apps.example']);
  });

  it('refuses to start without a MEDIA_URL_SIGNING_SECRET', async () => {
    vi.stubEnv('MEDIA_URL_SIGNING_SECRET', undefined);

    await expect(ConfigModule.forRoot(configModuleOptions([]))).rejects.toThrow(
      'Config validation error: MEDIA_URL_SIGNING_SECRET: is required',
    );
  });

  it.for([
    { value: 'x'.repeat(31), message: 'must be at least 32 characters' },
    { value: ' '.repeat(40), message: 'must not be blank' },
  ])('refuses the MEDIA_URL_SIGNING_SECRET $value', ({ value, message }) => {
    const result = envSchema.safeParse({ ...REQUIRED_ENV, MEDIA_URL_SIGNING_SECRET: value });

    expect(result.error?.issues.map(({ path, message: text }) => ({ path, text }))).toEqual([
      { path: ['MEDIA_URL_SIGNING_SECRET'], text: message },
    ]);
  });

  it.for([
    { name: 'the local development secret', secret: LOCAL_DEV_MEDIA_URL_SIGNING_SECRET },
    { name: 'the test secret', secret: TEST_MEDIA_URL_SIGNING_SECRET },
  ])(
    'refuses to start in production with $name as MEDIA_URL_SIGNING_SECRET',
    async ({ secret }) => {
      vi.stubEnv('NODE_ENV', 'production');
      vi.stubEnv('JWT_ACCESS_SECRET', 'kq3V9x-production-grade-secret-7Hd2LmZp0Rw');
      vi.stubEnv('MEDIA_URL_SIGNING_SECRET', secret);

      await expect(ConfigModule.forRoot(configModuleOptions([]))).rejects.toThrow(
        'Config validation error: MEDIA_URL_SIGNING_SECRET: must not be the development value in production',
      );
    },
  );

  it('names both development secrets in production', () => {
    const result = envSchema.safeParse({
      ...REQUIRED_ENV,
      ...SMTP_ENV,
      NODE_ENV: 'production',
      JWT_ACCESS_SECRET: LOCAL_DEV_JWT_ACCESS_SECRET,
      MEDIA_URL_SIGNING_SECRET: LOCAL_DEV_MEDIA_URL_SIGNING_SECRET,
    });

    expect(result.error?.issues.map(({ path }) => path)).toEqual([
      ['JWT_ACCESS_SECRET'],
      ['MEDIA_URL_SIGNING_SECRET'],
    ]);
  });

  it('accepts a strong MEDIA_URL_SIGNING_SECRET in production', () => {
    const result = envSchema.safeParse({
      ...REQUIRED_ENV,
      ...SMTP_ENV,
      NODE_ENV: 'production',
      JWT_ACCESS_SECRET: 'kq3V9x-production-grade-secret-7Hd2LmZp0Rw',
      MEDIA_URL_SIGNING_SECRET: 'Zr8pQ2-production-media-secret-Lw4Hc9Vt1Nb',
    });

    expect(result.success).toBe(true);
  });

  it('lists the MEDIA_URL_SIGNING_SECRET of .env.example as a non-secret value', async () => {
    const example = await readFile(resolve(WORKSPACE_ROOT, '.env.example'), 'utf8');
    const value = /^MEDIA_URL_SIGNING_SECRET=(.*)$/m.exec(example)?.[1];

    expect(value).toBe(LOCAL_DEV_MEDIA_URL_SIGNING_SECRET);
    expect(NON_SECRET_MEDIA_URL_SIGNING_SECRETS).toContain(value);
  });

  it.for([
    { value: '0', message: 'must be at least 1' },
    { value: 'many', message: 'must be a number' },
  ])('refuses the MEDIA_UPLOAD_CONCURRENCY $value', ({ value, message }) => {
    const result = envSchema.safeParse({ ...REQUIRED_ENV, MEDIA_UPLOAD_CONCURRENCY: value });

    expect(result.error?.issues.map(({ path, message: text }) => ({ path, text }))).toEqual([
      { path: ['MEDIA_UPLOAD_CONCURRENCY'], text: message },
    ]);
  });

  it('refuses an unknown MEDIA_STORAGE_DRIVER', () => {
    const result = envSchema.safeParse({ ...REQUIRED_ENV, MEDIA_STORAGE_DRIVER: 's3' });

    expect(result.error?.issues.map(({ path, message }) => ({ path, message }))).toEqual([
      { path: ['MEDIA_STORAGE_DRIVER'], message: 'must be one of: local' },
    ]);
  });

  it.for([
    { value: ' /var/lib/libro/media ', root: '/var/lib/libro/media' },
    { value: '', root: './storage/media' },
    { value: '   ', root: './storage/media' },
  ])('parses MEDIA_LOCAL_ROOT $value', ({ value, root }) => {
    expect(envSchema.parse({ ...REQUIRED_ENV, MEDIA_LOCAL_ROOT: value }).MEDIA_LOCAL_ROOT).toBe(
      root,
    );
  });

  it.for([
    { value: 'https://api.example.test', url: 'https://api.example.test' },
    { value: 'https://api.example.test/', url: 'https://api.example.test' },
    { value: 'http://192.168.1.20:3000/libro/', url: 'http://192.168.1.20:3000/libro' },
  ])('parses PUBLIC_API_URL $value', ({ value, url }) => {
    expect(envSchema.parse({ ...REQUIRED_ENV, PUBLIC_API_URL: value }).PUBLIC_API_URL).toBe(url);
  });

  it.for([
    'api.example.test',
    'ftp://api.example.test',
    'https://api.example.test/?a=1',
    'https://api.example.test/#top',
  ])('refuses the PUBLIC_API_URL %j', (value) => {
    const result = envSchema.safeParse({ ...REQUIRED_ENV, PUBLIC_API_URL: value });

    expect(result.error?.issues.map(({ path, message }) => ({ path, message }))).toEqual([
      {
        path: ['PUBLIC_API_URL'],
        message: 'must be an absolute http:// or https:// URL without query or fragment',
      },
    ]);
  });

  it('accepts a blank GOOGLE_CLIENT_IDS as no client ids', () => {
    expect(envSchema.parse({ ...REQUIRED_ENV, GOOGLE_CLIENT_IDS: '  ' }).GOOGLE_CLIENT_IDS).toEqual(
      [],
    );
  });
});

describe('env files', () => {
  let directory: string;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'libro-env-'));
    vi.stubEnv('LIBRO_ENV_PROBE', undefined);
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  });

  it('lets .env.local override .env outside of tests', async () => {
    await writeFile(join(directory, '.env'), 'LIBRO_ENV_PROBE=from-env\n');
    await writeFile(join(directory, '.env.local'), 'LIBRO_ENV_PROBE=from-env-local\n');

    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule.forRoot(configModuleOptions(envFilePaths('development', directory)))],
    }).compile();

    expect(moduleRef.get(ConfigService).get<string>('LIBRO_ENV_PROBE')).toBe('from-env-local');
  });

  it('loads only .env.test in the test environment', async () => {
    await writeFile(join(directory, '.env'), 'LIBRO_ENV_PROBE=from-env\n');
    await writeFile(join(directory, '.env.local'), 'LIBRO_ENV_PROBE=from-env-local\n');
    await writeFile(join(directory, '.env.test'), 'LIBRO_ENV_PROBE=from-env-test\n');

    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule.forRoot(configModuleOptions(envFilePaths('test', directory)))],
    }).compile();

    expect(moduleRef.get(ConfigService).get<string>('LIBRO_ENV_PROBE')).toBe('from-env-test');
  });
});

describe('loadEnv for the TypeORM CLI', () => {
  let directory: string;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'libro-load-env-'));
    vi.stubEnv('PORT', undefined);
    vi.stubEnv('LIBRO_ENV_PROBE', undefined);
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await rm(directory, { recursive: true, force: true });
  });

  it('loads env files with the same precedence as the api', async () => {
    await writeFile(join(directory, '.env'), 'PORT=4001\nLIBRO_ENV_PROBE=from-env\n');
    await writeFile(join(directory, '.env.local'), 'PORT=4002\n');

    const env = loadEnv(envFilePaths('development', directory));

    expect(env.PORT).toBe(4002);
    expect(process.env.LIBRO_ENV_PROBE).toBe('from-env');
  });

  it('keeps real environment variables over env files', async () => {
    vi.stubEnv('DATABASE_URL', 'postgres://libro_app@127.0.0.1:5433/from_process');
    await writeFile(
      join(directory, '.env'),
      'DATABASE_URL=postgres://libro_app@127.0.0.1:5433/from_file\n',
    );

    const env = loadEnv(envFilePaths('development', directory));

    expect(env.DATABASE_URL).toBe('postgres://libro_app@127.0.0.1:5433/from_process');
  });

  it('refuses an invalid environment and names every broken variable', () => {
    vi.stubEnv('PORT', 'not-a-port');
    vi.stubEnv('DATABASE_URL', 'mysql://root@localhost/libro');

    expect(() => loadEnv([])).toThrow(
      [
        'Config validation error:',
        '✖ must be a number',
        '  → at PORT',
        '✖ must be a postgres:// or postgresql:// connection URL',
        '  → at DATABASE_URL',
      ].join('\n'),
    );
  });
});
