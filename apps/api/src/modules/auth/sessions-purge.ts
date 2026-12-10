export const SESSIONS_PURGE = Symbol('SESSIONS_PURGE');

export interface SessionsPurgeReport {
  readonly expired: number;
  readonly revoked: number;
}

export interface SessionsPurge {
  purgeEnded(): Promise<SessionsPurgeReport>;
}
