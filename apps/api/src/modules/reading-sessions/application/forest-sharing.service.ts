import { Inject, Injectable } from '@nestjs/common';
import type { ForestSharing } from '../forest-sharing.js';
import {
  SHARING_SETTINGS_REPOSITORY,
  type SharingSettingsRepository,
} from './sharing-settings-repository.js';

@Injectable()
export class ForestSharingService implements ForestSharing {
  constructor(
    @Inject(SHARING_SETTINGS_REPOSITORY) private readonly settings: SharingSettingsRepository,
  ) {}

  sharesForestWithFollowers(userId: string): Promise<boolean> {
    return this.settings.sharesForest(userId);
  }
}
