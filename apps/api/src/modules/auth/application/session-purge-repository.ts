export const SESSION_PURGE_REPOSITORY = Symbol('SESSION_PURGE_REPOSITORY');

export interface SessionPurgeRepository {
  deleteExpired(limit: number): Promise<number>;
  deleteRevokedBefore(retentionDays: number, limit: number): Promise<number>;
}
