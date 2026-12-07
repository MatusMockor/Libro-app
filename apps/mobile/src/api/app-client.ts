export const APP_VERSION_HEADER = 'X-App-Version';
export const PLATFORM_HEADER = 'X-Platform';

export const APP_PLATFORMS = ['ios', 'android'] as const;

export type AppPlatform = (typeof APP_PLATFORMS)[number];

export interface AppClient {
  readonly version: string;
  readonly platform: AppPlatform;
}

export function appClientOf(os: string, version: string): AppClient | undefined {
  const platform = APP_PLATFORMS.find((candidate) => candidate === os);
  if (platform === undefined) {
    return undefined;
  }

  return { version, platform };
}
