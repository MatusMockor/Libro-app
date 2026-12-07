import * as ImagePicker from 'expo-image-picker';
import type { PhotoPick, PhotoPicker } from './photo-picker';

const FALLBACK_MIME_TYPE = 'image/jpeg';
const FALLBACK_FILE_NAME = 'avatar.jpg';
const SQUARE: [number, number] = [1, 1];
const QUALITY = 0.9;

export class ExpoPhotoPicker implements PhotoPicker {
  async pick(): Promise<PhotoPick> {
    const result = await launch();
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

    return {
      kind: 'picked',
      photo: {
        uri: asset.uri,
        mimeType: asset.mimeType ?? FALLBACK_MIME_TYPE,
        fileName: asset.fileName ?? FALLBACK_FILE_NAME,
      },
    };
  }
}

async function launch(): Promise<ImagePicker.ImagePickerResult | undefined> {
  try {
    return await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: SQUARE,
      quality: QUALITY,
      preferredAssetRepresentationMode:
        ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
    });
  } catch {
    return undefined;
  }
}
