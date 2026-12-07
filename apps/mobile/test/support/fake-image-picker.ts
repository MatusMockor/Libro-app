export type PickerAnswer = 'pick' | 'cancel' | 'fail';

export const PICKED_PHOTO = {
  uri: 'file:///photos/finished-book.jpg',
  fileName: 'finished-book.jpg',
  mimeType: 'image/jpeg',
  width: 1200,
  height: 1600,
};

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
