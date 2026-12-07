import { Inject, Injectable } from '@nestjs/common';
import { PROFILE_DIRECTORY, type ProfileDirectory } from '../../profiles/index.js';
import { ClubEventManagementForbiddenException } from './club-event-management-forbidden.exception.js';

@Injectable()
export class ClubEventManagersService {
  constructor(@Inject(PROFILE_DIRECTORY) private readonly profiles: ProfileDirectory) {}

  async ensureManager(userId: string): Promise<void> {
    if ((await this.profiles.officialUserIds()).includes(userId)) {
      return;
    }

    throw new ClubEventManagementForbiddenException();
  }
}
