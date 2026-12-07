import type { ApiClient } from '../api';
import { settle, succeeded, type Outcome } from '../auth/outcome';
import type { LocalFiles } from './local-files';
import type { MediaUploads, UploadedMedia } from './media-uploads';
import type { PickedPhoto } from './photo-picker';

export const MEDIA_FILE_FIELD = 'file';

export class HttpMediaUploads implements MediaUploads {
  private readonly client: ApiClient;
  private readonly files: LocalFiles;

  constructor(client: ApiClient, files: LocalFiles) {
    this.client = client;
    this.files = files;
  }

  async upload(photo: PickedPhoto): Promise<Outcome<UploadedMedia>> {
    const form = mediaFormOf(this.files.fileAt(photo.uri));
    const outcome = await settle(() =>
      this.client.POST('/v1/media', {
        body: form as unknown as { file: string },
        bodySerializer: (body) => body as unknown as FormData,
      }),
    );
    if (!outcome.ok) {
      return outcome;
    }

    return succeeded({ id: outcome.value.id });
  }

  async discard(mediaId: string): Promise<void> {
    await settle(() =>
      this.client.DELETE('/v1/media/{mediaId}', { params: { path: { mediaId } } }),
    );
  }
}

export function mediaFormOf(file: Blob): FormData {
  const form = new FormData();
  form.append(MEDIA_FILE_FIELD, file);

  return form;
}
