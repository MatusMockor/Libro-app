import type { ApiClient } from '../api';
import { settle, succeeded, type Outcome } from '../auth/outcome';
import type { PickedPhoto } from './reading-types';

export type PhotoPick =
  | { readonly kind: 'picked'; readonly photo: PickedPhoto }
  | { readonly kind: 'cancelled' }
  | { readonly kind: 'failed' };

export interface PhotoLibrary {
  pick(): Promise<PhotoPick>;
}

export interface PhotoUploads {
  upload(photo: PickedPhoto): Promise<Outcome<string>>;
}

interface NativeFilePart {
  readonly uri: string;
  readonly name: string;
  readonly type: string;
}

export class HttpPhotoUploads implements PhotoUploads {
  private readonly client: ApiClient;

  constructor(client: ApiClient) {
    this.client = client;
  }

  async upload(photo: PickedPhoto): Promise<Outcome<string>> {
    const outcome = await settle(() =>
      this.client.POST('/v1/media', {
        body: { file: photo.uri },
        bodySerializer: () => photoForm(photo),
      }),
    );
    if (!outcome.ok) {
      return outcome;
    }

    return succeeded(outcome.value.id);
  }
}

function photoForm(photo: PickedPhoto): FormData {
  const part: NativeFilePart = { uri: photo.uri, name: photo.fileName, type: photo.mimeType };
  const form = new FormData();
  form.append('file', part as unknown as Blob);

  return form;
}
