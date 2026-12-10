import { Inject, Injectable } from '@nestjs/common';
import { REVOKED_SESSION_RETENTION_DAYS } from '../domain/session.js';
import type { SessionsPurge, SessionsPurgeReport } from '../sessions-purge.js';
import { SESSION_PURGE_BATCH_SIZE } from './session-purge-batch-size.js';
import {
  SESSION_PURGE_REPOSITORY,
  type SessionPurgeRepository,
} from './session-purge-repository.js';

type DeleteBatch = (limit: number) => Promise<number>;

@Injectable()
export class SessionsPurgeService implements SessionsPurge {
  constructor(
    @Inject(SESSION_PURGE_REPOSITORY) private readonly sessions: SessionPurgeRepository,
    @Inject(SESSION_PURGE_BATCH_SIZE) private readonly batchSize: number,
  ) {}

  async purgeEnded(): Promise<SessionsPurgeReport> {
    const expired = await this.inBatches((limit) => this.sessions.deleteExpired(limit));
    const revoked = await this.inBatches((limit) =>
      this.sessions.deleteRevokedBefore(REVOKED_SESSION_RETENTION_DAYS, limit),
    );

    return { expired, revoked };
  }

  private async inBatches(deleteBatch: DeleteBatch): Promise<number> {
    let deleted = 0;

    for (;;) {
      const batch = await deleteBatch(this.batchSize);
      deleted += batch;
      if (batch < this.batchSize) {
        return deleted;
      }
    }
  }
}
