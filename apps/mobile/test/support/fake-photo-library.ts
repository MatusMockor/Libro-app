export interface FakePhoto {
  readonly uri: string;
  readonly mimeType?: string;
  readonly fileName?: string;
}

export interface PickerOptions {
  readonly mediaTypes?: unknown;
  readonly allowsEditing?: boolean;
  readonly preferredAssetRepresentationMode?: string;
}

export class FakePhotoLibrary {
  next: FakePhoto | undefined = undefined;
  readonly launches: PickerOptions[] = [];

  launch(options: PickerOptions): Promise<unknown> {
    this.launches.push(options);
    if (this.next === undefined) {
      return Promise.resolve({ canceled: true, assets: null });
    }

    return Promise.resolve({
      canceled: false,
      assets: [{ width: 800, height: 800, type: 'image', ...this.next }],
    });
  }

  reset(): void {
    this.next = undefined;
    this.launches.length = 0;
  }
}

export const fakePhotoLibrary = new FakePhotoLibrary();
