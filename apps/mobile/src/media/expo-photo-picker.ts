import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import type { PhotoPick, PhotoPickOptions, PhotoPicker } from './photo-picker';

export const MAX_PHOTO_SIDE = 2048;
const SQUARE: [number, number] = [1, 1];
const JPEG_QUALITY = 0.9;
const PICKED_QUALITY = 0.85;
const FULL_QUALITY = 1;

interface PhotoSize {
  readonly width: number;
  readonly height: number;
}

export class ExpoPhotoPicker implements PhotoPicker {
  async pick(options: PhotoPickOptions): Promise<PhotoPick> {
    const result = await launch(options);
    if (result === undefined) {
      return { kind: 'failed' };
    }

    if (result.canceled) {
      return { kind: 'cancelled' };
    }

    const asset = result.assets[0];
    if (asset === undefined) {
      return { kind: 'cancelled' };
    }

    if (!options.reencodeAsJpeg) {
      return { kind: 'picked', photo: { uri: asset.uri } };
    }

    const uri = await asJpeg(asset.uri, asset);
    if (uri === undefined) {
      return { kind: 'unreadable' };
    }

    return { kind: 'picked', photo: { uri } };
  }
}

async function launch(
  options: PhotoPickOptions,
): Promise<ImagePicker.ImagePickerResult | undefined> {
  try {
    return await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: options.reencodeAsJpeg ? FULL_QUALITY : PICKED_QUALITY,
      preferredAssetRepresentationMode:
        ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
      ...(options.squareCrop ? { allowsEditing: true, aspect: SQUARE } : {}),
    });
  } catch {
    return undefined;
  }
}

async function asJpeg(uri: string, size: PhotoSize): Promise<string | undefined> {
  try {
    return await render(uri, size);
  } catch {
    return undefined;
  }
}

async function render(uri: string, size: PhotoSize): Promise<string> {
  const context = ImageManipulator.manipulate(uri);
  try {
    const resize = boundedResize(size);
    if (resize !== undefined) {
      context.resize(resize);
    }

    const image = await context.renderAsync();
    try {
      const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: JPEG_QUALITY });

      return saved.uri;
    } finally {
      image.release();
    }
  } finally {
    context.release();
  }
}

function boundedResize({ width, height }: PhotoSize): Partial<PhotoSize> | undefined {
  if (Math.max(width, height) <= MAX_PHOTO_SIDE) {
    return undefined;
  }

  return width >= height ? { width: MAX_PHOTO_SIDE } : { height: MAX_PHOTO_SIDE };
}
