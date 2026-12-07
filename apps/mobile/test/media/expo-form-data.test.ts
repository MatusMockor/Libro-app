import { describe, expect, it, jest } from '@jest/globals';
import { convertFormDataAsync } from 'expo/src/winter/fetch/convertFormData';
import { mediaFormOf } from '../../src/media/http-media-uploads';
import { FakeExpoFile, fakeFileSystem } from '../support/fake-file-system';

const PHOTO_URI = 'file:///cache/ImageManipulator/edited-1.jpg';
const PHOTO_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

class NativeFile {
  readonly name: string;
  readonly type: string;
  private readonly file: FakeExpoFile;

  constructor(uri: string) {
    this.file = new FakeExpoFile(uri);
    this.name = this.file.name;
    this.type = this.file.type;
  }

  async bytes(): Promise<Uint8Array> {
    return new Uint8Array(await this.file.arrayBuffer());
  }
}

describe('the media form under the Expo runtime', () => {
  it('serialises the photo file part with its name, type and bytes', async () => {
    fakeFileSystem.write(PHOTO_URI, PHOTO_BYTES);
    const restore = withExpoFormData();

    try {
      const form = mediaFormOf(new NativeFile(PHOTO_URI) as unknown as Blob);
      const { body, boundary } = await convertFormDataAsync(form, 'test-boundary');

      expect(boundary).toBe('test-boundary');
      const text = new TextDecoder('latin1').decode(body);
      expect(text).toContain(
        'content-disposition: form-data; name="file"; filename="edited-1.jpg"\r\n',
      );
      expect(text).toContain('content-type: image/jpeg\r\n');
      expect(text).toContain(new TextDecoder('latin1').decode(PHOTO_BYTES));
    } finally {
      restore();
    }
  });

  it('cannot serialise a React Native uri part', async () => {
    const restore = withExpoFormData();

    try {
      const form = new FormData();
      form.append('file', {
        uri: PHOTO_URI,
        name: 'edited-1.jpg',
        type: 'image/jpeg',
      } as unknown as Blob);

      await expect(convertFormDataAsync(form)).rejects.toThrow('Unsupported FormDataPart');
    } finally {
      restore();
    }
  });
});

type ExpoFormDataModule = typeof import('expo/src/winter/FormData');

function withExpoFormData(): () => void {
  const original = globalThis.FormData;
  const { installFormDataPatch } = jest.requireActual<ExpoFormDataModule>(
    'expo/src/winter/FormData',
  );
  const ReactNativeFormData = jest.requireActual<{ default: typeof FormData }>(
    'react-native/Libraries/Network/FormData',
  ).default;
  installFormDataPatch(ReactNativeFormData);
  globalThis.FormData = ReactNativeFormData;

  return () => {
    globalThis.FormData = original;
  };
}
