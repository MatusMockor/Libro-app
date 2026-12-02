import { Inject, Injectable } from '@nestjs/common';
import { MAX_BLOCKS } from '../domain/block.js';
import { BLOCK_REPOSITORY, type BlockRepository } from './block-repository.js';
import { BlockLimitReachedException } from './block-limit-reached.exception.js';
import { CannotBlockSelfException } from './cannot-block-self.exception.js';
import { ProfileNotFoundException } from './profile-not-found.exception.js';
import { ProfileProvisioningService } from './profile-provisioning.service.js';

@Injectable()
export class BlockService {
  constructor(
    @Inject(BLOCK_REPOSITORY) private readonly blocks: BlockRepository,
    private readonly provisioning: ProfileProvisioningService,
  ) {}

  async block(blockerId: string, blockedId: string): Promise<void> {
    ensureNotSelf(blockerId, blockedId);
    await this.provisioning.ensure(blockerId);

    const result = await this.blocks.block({ blockerId, blockedId, limit: MAX_BLOCKS });
    if (result === 'blocked_not_found') {
      throw new ProfileNotFoundException();
    }

    if (result === 'limit_reached') {
      throw new BlockLimitReachedException(MAX_BLOCKS);
    }
  }

  async unblock(blockerId: string, blockedId: string): Promise<void> {
    ensureNotSelf(blockerId, blockedId);

    if ((await this.blocks.unblock(blockerId, blockedId)) === 'blocked_not_found') {
      throw new ProfileNotFoundException();
    }
  }
}

function ensureNotSelf(blockerId: string, blockedId: string): void {
  if (blockerId === blockedId) {
    throw new CannotBlockSelfException();
  }
}
