import type { ApiClient, SessionBoundClients } from '../api';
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
  readonly localFiles: LocalFiles;
  readonly sessionBoundApi: SessionBoundClients;
  readonly sessions: AvatarSessions;
}

export function createProfileServices(api: ApiClient, device: ProfileDevice): ProfileServices {
  const { picker, localFiles, sessionBoundApi, sessions } = device;

  return {
    profiles: new HttpProfiles(api),
    social: new HttpSocialActions(api),
    privacy: new HttpPrivacySettings(api),
    forests: new HttpForests(api),
    reviews: new HttpProfileReviews(api),
    books: new HttpBookFinder(api),
    avatar: new HttpAvatarChanges(picker, sessions, (generation) => {
      const bound = sessionBoundApi.boundTo(generation);

      return {
        profiles: new HttpProfiles(bound),
        uploads: new HttpMediaUploads(bound, localFiles),
      };
    }),
  };
}
