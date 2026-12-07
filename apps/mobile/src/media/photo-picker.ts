export const PHOTO_PICKER_FAILED = 'photo_picker_failed';
export const PHOTO_UNREADABLE = 'photo_unreadable';

export interface PickedPhoto {
  readonly uri: string;
}

export interface PhotoPickOptions {
  readonly squareCrop: boolean;
  readonly reencodeAsJpeg: boolean;
}

export type PhotoPick =
  | { readonly kind: 'picked'; readonly photo: PickedPhoto }
  | { readonly kind: 'cancelled' }
  | { readonly kind: 'unreadable' }
  | { readonly kind: 'failed' };

export interface PhotoPicker {
  pick(options: PhotoPickOptions): Promise<PhotoPick>;
}
