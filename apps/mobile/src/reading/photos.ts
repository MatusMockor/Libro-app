import type { ApiClient } from '../api';
import { settle, succeeded, type Outcome } from '../auth/outcome';
import type { PickedPhoto } from './reading-types';

export type PhotoPick =
  | { readonly kind: 'picked'; readonly photo: PickedPhoto }
  | { readonly kind: 'cancelled' }
  | { readonly kind: 'failed' };

export interface PhotoLibrary {
  pick(): Promise<PhotoPick>;
  fileOf(photo: PickedPhoto): Blob;
}

export interface PhotoUploads {
  upload(photo: PickedPhoto): Promise<Outcome<string>>;
}

export class HttpPhotoUploads implements PhotoUploads {
  private readonly client: ApiClient;
  private readonly library: PhotoLibrary;

  constructor(client: ApiClient, library: PhotoLibrary) {
    this.client = client;
    this.library = library;
  }

  async upload(photo: PickedPhoto): Promise<Outcome<string>> {
    const outcome = await settle(() =>
      this.client.POST('/v1/media', {
        body: { file: photo.uri },
        bodySerializer: () => this.formOf(photo),
      }),
    );
    if (!outcome.ok) {
      return outcome;
    }

    return succeeded(outcome.value.id);
  }

  private formOf(photo: PickedPhoto): FormData {
    const form = new FormData();
    form.append('file', this.library.fileOf(photo), photo.fileName);

    return form;
  }
}
