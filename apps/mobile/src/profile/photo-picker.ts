export interface PickedPhoto {
  readonly uri: string;
  readonly mimeType: string;
  readonly fileName: string;
}

export type PhotoPick =
  | { readonly kind: 'picked'; readonly photo: PickedPhoto }
  | { readonly kind: 'cancelled' }
  | { readonly kind: 'failed' };

export interface PhotoPicker {
  pick(): Promise<PhotoPick>;
}
