import type { ApiClient } from '../api';
import { HttpMediaUploads } from '../media/http-media-uploads';
import type { LocalFiles } from '../media/local-files';
import type { PhotoPicker } from '../media/photo-picker';
import { HttpForests } from './forest';
import { HttpAvatarChanges, type AvatarSessions } from './http-avatar-changes';
import { HttpBookFinder } from './http-book-finder';
import { HttpPrivacySettings } from './http-privacy-settings';
import { HttpProfileReviews } from './http-profile-reviews';
import { HttpProfiles } from './http-profiles';
import { HttpSocialActions } from './http-social-actions';
import type { ProfileServices } from './profile-services';

export interface ProfileDevice {
  readonly picker: PhotoPicker;
  readonly files: LocalFiles;
  readonly sessions: AvatarSessions;
}

export function createProfileServices(api: ApiClient, device: ProfileDevice): ProfileServices {
  const profiles = new HttpProfiles(api);

  return {
    profiles,
    social: new HttpSocialActions(api),
    privacy: new HttpPrivacySettings(api),
    forests: new HttpForests(api),
    reviews: new HttpProfileReviews(api),
    books: new HttpBookFinder(api),
    avatar: new HttpAvatarChanges(
      profiles,
      device.picker,
      new HttpMediaUploads(api, device.files),
      device.sessions,
    ),
  };
}
