import type { Outcome } from '../auth/outcome';
import type { PickedPhoto } from './photo-picker';

export interface UploadedMedia {
  readonly id: string;
}

export interface MediaUploads {
  upload(photo: PickedPhoto): Promise<Outcome<UploadedMedia>>;
  discard(mediaId: string): Promise<void>;
}
