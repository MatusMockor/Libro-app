export const EMAIL_DRIVERS = ['smtp', 'log'] as const;

export type EmailDriver = (typeof EMAIL_DRIVERS)[number];
