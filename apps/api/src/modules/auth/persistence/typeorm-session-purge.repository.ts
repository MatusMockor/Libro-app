import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { SessionPurgeRepository } from '../application/session-purge-repository.js';
import { SessionEntity } from './session.entity.js';

const DELETE_EXPIRED = `
  WITH batch AS (
    SELECT id FROM auth.sessions
    WHERE expires_at <= clock_timestamp()
    LIMIT $1
    FOR UPDATE SKIP LOCKED
  )
  DELETE FROM auth.sessions AS session
  USING batch
  WHERE session.id = batch.id
`;

const DELETE_REVOKED_BEFORE = `
  WITH batch AS (
    SELECT id FROM auth.sessions
    WHERE revoked_at < clock_timestamp() - make_interval(days => $1::int)
    LIMIT $2
    FOR UPDATE SKIP LOCKED
  )
  DELETE FROM auth.sessions AS session
  USING batch
  WHERE session.id = batch.id
`;

type DeleteResult = [unknown[], number];

@Injectable()
export class TypeOrmSessionPurgeRepository implements SessionPurgeRepository {
  constructor(
    @InjectRepository(SessionEntity) private readonly sessions: Repository<SessionEntity>,
  ) {}

  async deleteExpired(limit: number): Promise<number> {
    const [, deleted] = await this.sessions.query<DeleteResult>(DELETE_EXPIRED, [limit]);

    return deleted;
  }

  async deleteRevokedBefore(retentionDays: number, limit: number): Promise<number> {
    const [, deleted] = await this.sessions.query<DeleteResult>(DELETE_REVOKED_BEFORE, [
      retentionDays,
      limit,
    ]);

    return deleted;
  }
}
