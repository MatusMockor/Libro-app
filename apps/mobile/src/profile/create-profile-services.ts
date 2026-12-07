import type { ApiClient } from '../api';
import { HttpAvatarChanges } from './http-avatar-changes';
import { HttpBookFinder } from './http-book-finder';
import { HttpForests } from './forest';
import { HttpPrivacySettings } from './http-privacy-settings';
import { HttpProfileReviews } from './http-profile-reviews';
import { HttpProfiles } from './http-profiles';
import { HttpSocialActions } from './http-social-actions';
import type { PhotoPicker } from './photo-picker';
import type { ProfileServices } from './profile-services';

export function createProfileServices(api: ApiClient, picker: PhotoPicker): ProfileServices {
  const profiles = new HttpProfiles(api);

  return {
    profiles,
    social: new HttpSocialActions(api),
    privacy: new HttpPrivacySettings(api),
    forests: new HttpForests(api),
    reviews: new HttpProfileReviews(api),
    books: new HttpBookFinder(api),
    avatar: new HttpAvatarChanges(api, profiles, picker),
  };
}
