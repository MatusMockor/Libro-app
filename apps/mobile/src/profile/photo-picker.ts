export interface PickedPhoto {
  readonly uri: string;
  readonly mimeType: string;
  readonly fileName: string;
}

export interface PhotoPicker {
  pick(): Promise<PickedPhoto | undefined>;
}
