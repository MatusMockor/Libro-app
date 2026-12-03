import { Inject, Injectable } from '@nestjs/common';
import { PROFILE_DIRECTORY, type ProfileDirectory } from '../../profiles/index.js';
import type { ContentModeration } from '../../../shared/content-moderation.js';

@Injectable()
export class ProfileOwnersService implements Pick<ContentModeration, 'ownerVisibleTo'> {
  constructor(@Inject(PROFILE_DIRECTORY) private readonly profiles: ProfileDirectory) {}

  async ownerVisibleTo(viewerId: string, userId: string): Promise<string | undefined> {
    const found = await this.profiles.findSummaries(viewerId, [userId]);

    return found.has(userId) ? userId : undefined;
  }
}
