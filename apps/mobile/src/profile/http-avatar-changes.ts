import type { ApiClient } from '../api';
import { clientProblem, failed, settle, succeeded, type Outcome } from '../auth/outcome';
import type { PhotoPicker, PickedPhoto } from './photo-picker';
import type { AvatarChanges, Profiles } from './profile-services';
import type { AvatarPreset, OwnProfile } from './profile-types';

const FILE_FIELD = 'file';

export const PHOTO_PICKER_FAILED = 'photo_picker_failed';

export class HttpAvatarChanges implements AvatarChanges {
  private readonly client: ApiClient;
  private readonly profiles: Profiles;
  private readonly picker: PhotoPicker;

  constructor(client: ApiClient, profiles: Profiles, picker: PhotoPicker) {
    this.client = client;
    this.profiles = profiles;
    this.picker = picker;
  }

  async choosePhoto(): Promise<Outcome<OwnProfile | undefined>> {
    const pick = await this.picker.pick();
    if (pick.kind === 'failed') {
      return failed(clientProblem(PHOTO_PICKER_FAILED));
    }

    if (pick.kind === 'cancelled') {
      return succeeded(undefined);
    }

    const media = await this.upload(pick.photo);
    if (!media.ok) {
      return media;
    }

    return this.profiles.update({ avatarMediaId: media.value.id });
  }

  choosePreset(preset: AvatarPreset): Promise<Outcome<OwnProfile>> {
    return this.profiles.update({ avatarPreset: preset });
  }

  remove(): Promise<Outcome<OwnProfile>> {
    return this.profiles.update({ avatarMediaId: null, avatarPreset: null });
  }

  private upload(photo: PickedPhoto) {
    const form = new FormData();
    form.append(FILE_FIELD, nativeFilePart(photo));

    return settle(() =>
      this.client.POST('/v1/media', {
        body: form as unknown as { file: string },
        bodySerializer: (body) => body as unknown as FormData,
      }),
    );
  }
}

export function nativeFilePart(photo: PickedPhoto): Blob {
  return { uri: photo.uri, name: photo.fileName, type: photo.mimeType } as unknown as Blob;
}
