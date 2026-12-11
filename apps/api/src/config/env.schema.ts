import { z } from 'zod';
import { AppVersion } from '../shared/app-version.js';
import { isCatalogueLanguage } from '../shared/catalogue-languages.js';
import { EMAIL_DRIVERS } from './email-driver.js';
import { MEDIA_STORAGE_DRIVERS } from './media-storage-driver.js';
import {
  NON_SECRET_JWT_ACCESS_SECRETS,
  NON_SECRET_MEDIA_URL_SIGNING_SECRETS,
} from './non-secret-values.js';
import { parseTrustProxy } from './trust-proxy.js';

const requiredOr = (message: string) => (issue: { input?: unknown }) =>
  issue.input === undefined ? 'is required' : message;

const SECRET_MIN_LENGTH = 32;
const SECRET_ERROR = `must be at least ${String(SECRET_MIN_LENGTH)} characters`;

const secret = z
  .string({ error: requiredOr(SECRET_ERROR) })
  .min(SECRET_MIN_LENGTH, { error: SECRET_ERROR })
  .refine((value) => value.trim() !== '', { error: 'must not be blank' });

const positiveInteger = (fallback: number) =>
  z.coerce
    .number({ error: 'must be a number' })
    .int({ error: 'must be an integer' })
    .min(1, { error: 'must be at least 1' })
    .default(fallback);

const nonNegativeInteger = (fallback: number) =>
  z.coerce
    .number({ error: 'must be a number' })
    .int({ error: 'must be an integer' })
    .min(0, { error: 'must be at least 0' })
    .default(fallback);

const TRUST_PROXY_ERROR =
  'must be a hop count or a comma-separated list of IP addresses, CIDR ranges, loopback, linklocal or uniquelocal';

const trustProxy = z
  .string({ error: TRUST_PROXY_ERROR })
  .optional()
  .transform((value, context) => {
    if (value === undefined || value.trim() === '') {
      return 0;
    }

    const trusted = parseTrustProxy(value.trim());
    if (trusted === undefined) {
      context.issues.push({ code: 'custom', input: value, message: TRUST_PROXY_ERROR });
      return z.NEVER;
    }

    return trusted;
  });

const APP_VERSION_ERROR = 'must be a version like 1.4.0';

const appVersion = z
  .string({ error: APP_VERSION_ERROR })
  .default('0.0.0')
  .transform((value, context) => {
    const version = AppVersion.parse(value);
    if (!version) {
      context.issues.push({ code: 'custom', input: value, message: APP_VERSION_ERROR });
      return z.NEVER;
    }

    return version;
  });

const commaSeparatedList = z
  .string({ error: 'must be a comma-separated list' })
  .optional()
  .transform((value) => [
    ...new Set(
      (value ?? '')
        .split(',')
        .map((item) => item.trim())
        .filter((item) => item !== ''),
    ),
  ]);

const ISBN_LOOKUP_SOURCE_NAMES = ['open_library'] as const;

const isbnLookupSources = z
  .string({ error: 'must be a comma-separated list' })
  .default('')
  .transform((value) => [
    ...new Set(
      value
        .split(',')
        .map((item) => item.trim())
        .filter((item) => item !== ''),
    ),
  ])
  .pipe(
    z.array(
      z.enum(ISBN_LOOKUP_SOURCE_NAMES, {
        error: `must list only: ${ISBN_LOOKUP_SOURCE_NAMES.join(', ')}`,
      }),
    ),
  );

const LANGUAGE_LIST_ERROR =
  'must be a comma-separated list of supported ISO 639-1 codes like sk,cs,en';

const catalogueLanguages = z
  .string({ error: LANGUAGE_LIST_ERROR })
  .default('sk,cs,en')
  .transform((value) => [
    ...new Set(
      value
        .split(',')
        .map((item) => item.trim().toLowerCase())
        .filter((item) => item !== ''),
    ),
  ])
  .pipe(
    z
      .array(z.string().refine(isCatalogueLanguage, { error: LANGUAGE_LIST_ERROR }))
      .min(1, { error: LANGUAGE_LIST_ERROR }),
  );

export const DEFAULT_MEDIA_LOCAL_ROOT = './storage/media';

export const mediaStorageDriverSchema = z
  .enum(MEDIA_STORAGE_DRIVERS, {
    error: `must be one of: ${MEDIA_STORAGE_DRIVERS.join(', ')}`,
  })
  .default('local');

const directoryPath = (fallback: string) =>
  z
    .string({ error: 'must be a directory path' })
    .optional()
    .transform((value) => (value === undefined || value.trim() === '' ? fallback : value.trim()));

const PUBLIC_URL_ERROR = 'must be an absolute http:// or https:// URL without query or fragment';

const publicUrl = (fallback: string) =>
  z
    .url({ protocol: /^https?$/, error: PUBLIC_URL_ERROR })
    .refine((value) => !/[?#]/.test(value), { error: PUBLIC_URL_ERROR })
    .default(fallback)
    .transform((value) => value.replace(/\/+$/, ''));

const optionalText = z
  .string()
  .optional()
  .transform((value) => (value === undefined || value.trim() === '' ? undefined : value.trim()));

const BOOLEAN_ERROR = 'must be true or false';

const booleanFlag = z
  .enum(['true', 'false'], { error: BOOLEAN_ERROR })
  .default('false')
  .transform((value) => value === 'true');

const port = (fallback: number) =>
  z.coerce
    .number({ error: 'must be a number' })
    .int({ error: 'must be an integer' })
    .min(1, { error: 'must be between 1 and 65535' })
    .max(65535, { error: 'must be between 1 and 65535' })
    .default(fallback);

const optionalEmailAddress = optionalText.pipe(
  z.email({ error: 'must be an email address' }).optional(),
);

export const PASSWORD_RESET_TOKEN_PLACEHOLDER = '{token}';

const PASSWORD_RESET_URL_ERROR = `must be a URL containing ${PASSWORD_RESET_TOKEN_PLACEHOLDER}`;

const passwordResetUrl = z
  .string({ error: PASSWORD_RESET_URL_ERROR })
  .default(`readmore://reset-password?token=${PASSWORD_RESET_TOKEN_PLACEHOLDER}`)
  .refine(
    (value) =>
      value.includes(PASSWORD_RESET_TOKEN_PLACEHOLDER) &&
      URL.canParse(value.replaceAll(PASSWORD_RESET_TOKEN_PLACEHOLDER, 'token')),
    { error: PASSWORD_RESET_URL_ERROR },
  );

const emailDriverSchema = z
  .enum(EMAIL_DRIVERS, { error: `must be one of: ${EMAIL_DRIVERS.join(', ')}` })
  .default('log');

type SmtpRequiredKey = 'SMTP_HOST' | 'EMAIL_FROM' | 'SMTP_PASSWORD';

const NON_SECRET_VALUES = [
  { key: 'JWT_ACCESS_SECRET', values: NON_SECRET_JWT_ACCESS_SECRETS },
  { key: 'MEDIA_URL_SIGNING_SECRET', values: NON_SECRET_MEDIA_URL_SIGNING_SECRETS },
] as const;

export const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'], {
        error: 'must be one of: development, test, production',
      })
      .default('development'),
    PORT: port(3000),
    DATABASE_URL: z.url({
      protocol: /^postgres(ql)?$/,
      error: requiredOr('must be a postgres:// or postgresql:// connection URL'),
    }),
    MIN_APP_VERSION_IOS: appVersion,
    MIN_APP_VERSION_ANDROID: appVersion,
    JWT_ACCESS_SECRET: secret,
    AUTH_RATE_LIMIT_MAX: positiveInteger(10),
    AUTH_RATE_LIMIT_WINDOW_SECONDS: positiveInteger(60),
    TRUST_PROXY: trustProxy,
    GOOGLE_CLIENT_IDS: commaSeparatedList,
    MEDIA_STORAGE_DRIVER: mediaStorageDriverSchema,
    MEDIA_LOCAL_ROOT: directoryPath(DEFAULT_MEDIA_LOCAL_ROOT),
    MEDIA_URL_SIGNING_SECRET: secret,
    PUBLIC_API_URL: publicUrl('http://localhost:3000'),
    MEDIA_UPLOAD_CONCURRENCY: positiveInteger(4),
    EMAIL_DRIVER: emailDriverSchema,
    EMAIL_FROM: optionalEmailAddress,
    SMTP_HOST: optionalText,
    SMTP_PORT: port(587),
    SMTP_SECURE: booleanFlag,
    SMTP_ALLOW_INSECURE: booleanFlag,
    SMTP_USER: optionalText,
    SMTP_PASSWORD: z
      .string()
      .optional()
      .transform((value) => (value === '' ? undefined : value)),
    PASSWORD_RESET_URL: passwordResetUrl,
    ISBN_LOOKUP_SOURCES: isbnLookupSources,
    CATALOGUE_LANGUAGES: catalogueLanguages,
    OPEN_LIBRARY_CONTACT: optionalText,
    OPEN_LIBRARY_MIN_REQUEST_INTERVAL_MS: nonNegativeInteger(1000),
    OPEN_LIBRARY_LOOKUP_TIMEOUT_MS: positiveInteger(10000),
  })
  .check((context) => {
    if (
      !context.value.ISBN_LOOKUP_SOURCES.includes('open_library') ||
      context.value.OPEN_LIBRARY_CONTACT !== undefined
    ) {
      return;
    }

    context.issues.push({
      code: 'custom',
      path: ['OPEN_LIBRARY_CONTACT'],
      input: context.value.OPEN_LIBRARY_CONTACT,
      message: 'is required when ISBN_LOOKUP_SOURCES lists open_library',
    });
  })
  .check((context) => {
    if (context.value.EMAIL_DRIVER !== 'smtp') {
      return;
    }

    const required: readonly SmtpRequiredKey[] =
      context.value.SMTP_USER === undefined
        ? ['SMTP_HOST', 'EMAIL_FROM']
        : ['SMTP_HOST', 'EMAIL_FROM', 'SMTP_PASSWORD'];

    for (const key of required.filter((name) => context.value[name] === undefined)) {
      context.issues.push({
        code: 'custom',
        path: [key],
        input: context.value[key],
        message: 'is required when EMAIL_DRIVER is smtp',
      });
    }
  })
  .check((context) => {
    if (context.value.NODE_ENV !== 'production') {
      return;
    }

    for (const { key, values } of NON_SECRET_VALUES) {
      const value = context.value[key];
      if (values.includes(value)) {
        context.issues.push({
          code: 'custom',
          path: [key],
          input: value,
          message: 'must not be the development value in production',
        });
      }
    }

    if (context.value.EMAIL_DRIVER !== 'smtp') {
      context.issues.push({
        code: 'custom',
        path: ['EMAIL_DRIVER'],
        input: context.value.EMAIL_DRIVER,
        message: 'must be smtp in production',
      });
    }

    if (context.value.SMTP_ALLOW_INSECURE) {
      context.issues.push({
        code: 'custom',
        path: ['SMTP_ALLOW_INSECURE'],
        input: context.value.SMTP_ALLOW_INSECURE,
        message: 'must not be true in production',
      });
    }
  });

export type Env = z.infer<typeof envSchema>;
