export type PickerAnswer = 'pick' | 'cancel' | 'fail';

export const PICKED_PHOTO = {
  uri: 'file:///cache/ImagePicker/3f2a9c51.jpeg',
  fileName: 'IMG_0042.HEIC',
  mimeType: 'image/jpeg',
  width: 1200,
  height: 1600,
};

export const PICKED_PHOTO_FILE_NAME = '3f2a9c51.jpeg';

export const PICKED_PHOTO_BYTES = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);

export class FakePhotoFile extends File {
  readonly uri: string;

  constructor(uri: string) {
    super(
      uri === PICKED_PHOTO.uri ? [PICKED_PHOTO_BYTES] : [],
      uri.slice(uri.lastIndexOf('/') + 1),
      { type: uri === PICKED_PHOTO.uri ? PICKED_PHOTO.mimeType : '' },
    );
    this.uri = uri;
  }
}

export class FakeImagePicker {
  answer: PickerAnswer = 'pick';
  readonly launches: unknown[] = [];

  launch(options: unknown): Promise<unknown> {
    this.launches.push(options);
    if (this.answer === 'fail') {
      return Promise.reject(new Error('Photo library unavailable'));
    }

    if (this.answer === 'cancel') {
      return Promise.resolve({ canceled: true, assets: null });
    }

    return Promise.resolve({ canceled: false, assets: [PICKED_PHOTO] });
  }

  reset(): void {
    this.answer = 'pick';
    this.launches.length = 0;
  }
}

export const fakeImagePicker = new FakeImagePicker();
