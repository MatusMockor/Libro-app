import { File } from 'expo-file-system';
import type { LocalFiles } from './local-files';

export class ExpoLocalFiles implements LocalFiles {
  fileAt(uri: string): Blob {
    return new File(uri);
  }
}
