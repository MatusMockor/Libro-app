import {
  launchImageLibraryAsync,
  UIImagePickerPreferredAssetRepresentationMode,
  type ImagePickerResult,
} from 'expo-image-picker';
import type { PhotoLibrary, PhotoPick } from './photos';

const PHOTO_QUALITY = 0.85;
const FALLBACK_FILE_NAME = 'photo.jpg';
const FALLBACK_MIME_TYPE = 'image/jpeg';

export class ExpoPhotoLibrary implements PhotoLibrary {
  async pick(): Promise<PhotoPick> {
    const result = await openLibrary();
    if (result === undefined) {
      return { kind: 'failed' };
    }

    const asset = result.canceled ? undefined : result.assets[0];
    if (asset === undefined) {
      return { kind: 'cancelled' };
    }

    return {
      kind: 'picked',
      photo: {
        uri: asset.uri,
        fileName: asset.fileName ?? FALLBACK_FILE_NAME,
        mimeType: asset.mimeType ?? FALLBACK_MIME_TYPE,
      },
    };
  }
}

async function openLibrary(): Promise<ImagePickerResult | undefined> {
  try {
    return await launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: PHOTO_QUALITY,
      preferredAssetRepresentationMode: UIImagePickerPreferredAssetRepresentationMode.Compatible,
    });
  } catch {
    return undefined;
  }
}
