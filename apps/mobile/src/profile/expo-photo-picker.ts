import * as ImagePicker from 'expo-image-picker';
import type { PhotoPicker, PickedPhoto } from './photo-picker';

const FALLBACK_MIME_TYPE = 'image/jpeg';
const FALLBACK_FILE_NAME = 'avatar.jpg';
const SQUARE: [number, number] = [1, 1];
const QUALITY = 0.9;

export class ExpoPhotoPicker implements PhotoPicker {
  async pick(): Promise<PickedPhoto | undefined> {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: SQUARE,
      quality: QUALITY,
      preferredAssetRepresentationMode:
        ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
    });
    if (result.canceled) {
      return undefined;
    }

    const asset = result.assets[0];
    if (asset === undefined) {
      return undefined;
    }

    return {
      uri: asset.uri,
      mimeType: asset.mimeType ?? FALLBACK_MIME_TYPE,
      fileName: asset.fileName ?? FALLBACK_FILE_NAME,
    };
  }
}
