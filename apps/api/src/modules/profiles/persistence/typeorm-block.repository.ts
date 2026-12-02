import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { BlockRepository, NewBlock, UnblockResult } from '../application/block-repository.js';
import { decideBlock, type BlockDecision } from '../domain/block.js';
import { BlockEntity } from './block.entity.js';
import { LOCK_FOLLOWS_OF } from './follow-locks.sql.js';

const LOCK_BLOCKED = `
  SELECT user_id FROM profiles.profiles WHERE user_id = $1 FOR KEY SHARE
`;

const SELECT_BLOCKING_STATE = `
  SELECT EXISTS (
           SELECT 1 FROM profiles.blocks WHERE blocker_id = $1 AND blocked_id = $2
         ) AS blocking,
         (SELECT count(*)::int FROM profiles.blocks WHERE blocker_id = $1) AS "blockingCount"
`;

const INSERT_BLOCK = `
  INSERT INTO profiles.blocks (blocker_id, blocked_id)
  VALUES ($1, $2)
  ON CONFLICT (blocker_id, blocked_id) DO NOTHING
`;

const DELETE_FOLLOWS_EITHER_WAY = `
  DELETE FROM profiles.follows
  WHERE (follower_id = $1 AND followee_id = $2) OR (follower_id = $2 AND followee_id = $1)
`;

const DELETE_BLOCK = `
  WITH removed AS (
    DELETE FROM profiles.blocks WHERE blocker_id = $1 AND blocked_id = $2
  )
  SELECT EXISTS (SELECT 1 FROM profiles.profiles WHERE user_id = $2) AS "blockedExists"
`;

const SELECT_BLOCKED_EITHER_WAY = `
  (SELECT blocked_id AS "userId"
   FROM profiles.blocks
   WHERE blocker_id = $1
   ORDER BY created_at DESC, blocked_id
   LIMIT $2)
  UNION
  (SELECT blocker_id
   FROM profiles.blocks
   WHERE blocked_id = $1
   ORDER BY created_at DESC, blocker_id
   LIMIT $2)
`;

interface BlockingState {
  readonly blocking: boolean;
  readonly blockingCount: number;
}

@Injectable()
export class TypeOrmBlockRepository implements BlockRepository {
  constructor(@InjectRepository(BlockEntity) private readonly blocks: Repository<BlockEntity>) {}

  block({ blockerId, blockedId, limit }: NewBlock): Promise<BlockDecision> {
    return this.blocks.manager.transaction(async (manager) => {
      for (const userId of [blockerId, blockedId].sort()) {
        await manager.query(LOCK_FOLLOWS_OF, [userId]);
      }
      const blocked = await manager.query<unknown[]>(LOCK_BLOCKED, [blockedId]);
      const [state] = await manager.query<[BlockingState]>(SELECT_BLOCKING_STATE, [
        blockerId,
        blockedId,
      ]);
      const decision = decideBlock({ ...state, blockedExists: blocked.length > 0 }, limit);
      if (decision === 'blocked') {
        await manager.query(INSERT_BLOCK, [blockerId, blockedId]);
        await manager.query(DELETE_FOLLOWS_EITHER_WAY, [blockerId, blockedId]);
      }

      return decision;
    });
  }

  async unblock(blockerId: string, blockedId: string): Promise<UnblockResult> {
    const [{ blockedExists }] = await this.blocks.query<[{ blockedExists: boolean }]>(
      DELETE_BLOCK,
      [blockerId, blockedId],
    );

    return blockedExists ? 'unblocked' : 'blocked_not_found';
  }

  async blockedEitherWay(userId: string, limitPerDirection: number): Promise<string[]> {
    const rows = await this.blocks.query<{ userId: string }[]>(SELECT_BLOCKED_EITHER_WAY, [
      userId,
      limitPerDirection,
    ]);

    return rows.map((row) => row.userId);
  }
}
