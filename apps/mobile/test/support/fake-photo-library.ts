import { fakeFileSystem } from './fake-file-system';

export interface FakePhoto {
  readonly uri: string;
  readonly fileName?: string;
  readonly width?: number;
  readonly height?: number;
  readonly mimeType?: string;
}

export interface PickerOptions {
  readonly mediaTypes?: unknown;
  readonly allowsEditing?: boolean;
  readonly aspect?: readonly number[];
  readonly quality?: number;
  readonly preferredAssetRepresentationMode?: string;
}

export interface Manipulation {
  readonly source: string;
  readonly resize: { readonly width?: number; readonly height?: number } | undefined;
  readonly saveOptions: { readonly format?: string; readonly compress?: number } | undefined;
  readonly output: string;
}

const JPEG_MAGIC = [0xff, 0xd8, 0xff, 0xe0];

export class FakePhotoLibrary {
  next: FakePhoto | undefined = undefined;
  failNext = false;
  failManipulation = false;
  readonly launches: PickerOptions[] = [];
  readonly manipulations: Manipulation[] = [];
  private pending: ((result: unknown) => void) | undefined = undefined;
  holdNext = false;

  offer(photo: FakePhoto, bytes: Uint8Array<ArrayBuffer>): void {
    this.next = photo;
    fakeFileSystem.write(photo.uri, bytes);
  }

  launch(options: PickerOptions): Promise<unknown> {
    this.launches.push(options);
    if (this.failNext) {
      return Promise.reject(new Error('Photo library unavailable'));
    }

    const result = this.resultOf(this.next);
    if (this.holdNext) {
      return new Promise((resolve) => {
        this.pending = resolve;
      });
    }

    return Promise.resolve(result);
  }

  releaseHeld(): void {
    const resolve = this.pending;
    this.pending = undefined;
    this.holdNext = false;
    resolve?.(this.resultOf(this.next));
  }

  manipulate(source: string) {
    let resize: Manipulation['resize'] = undefined;
    const context = {
      resize: (size: Manipulation['resize']) => {
        resize = size;

        return context;
      },
      renderAsync: () => {
        if (this.failManipulation) {
          return Promise.reject(new Error('Cannot decode image'));
        }

        return Promise.resolve({
          saveAsync: (saveOptions: Manipulation['saveOptions']) => {
            const output = `file:///cache/ImageManipulator/edited-${String(this.manipulations.length + 1)}.jpg`;
            this.manipulations.push({ source, resize, saveOptions, output });
            fakeFileSystem.write(output, editedBytesOf(source));

            return Promise.resolve({ uri: output, width: 1000, height: 1000 });
          },
          release: () => undefined,
        });
      },
      release: () => undefined,
    };

    return context;
  }

  reset(): void {
    this.next = undefined;
    this.failNext = false;
    this.failManipulation = false;
    this.holdNext = false;
    this.pending = undefined;
    this.launches.length = 0;
    this.manipulations.length = 0;
  }

  private resultOf(photo: FakePhoto | undefined): unknown {
    if (photo === undefined) {
      return { canceled: true, assets: null };
    }

    return {
      canceled: false,
      assets: [{ width: 800, height: 800, type: 'image', ...photo }],
    };
  }
}

export function editedBytesOf(source: string): Uint8Array<ArrayBuffer> {
  return new Uint8Array([...JPEG_MAGIC, ...new TextEncoder().encode(source)]);
}

export const fakePhotoLibrary = new FakePhotoLibrary();
