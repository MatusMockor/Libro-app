import type { ApiClient } from '../api';
import type { Clock } from '../auth/clock';
import type { MediaUploads } from '../media/media-uploads';
import type { PhotoPickOptions, PhotoPicker } from '../media/photo-picker';
import { HttpBookFinder, type BookFinder } from './book-finder';
import { HttpLibrary, type Library } from './library';
import { HttpReadingCompletion, type ReadingCompletion } from './reading-completion';
import { HttpReadingSessions, type ReadingSessions } from './reading-sessions';
import { HttpReadingTrees, type ReadingTrees } from './reading-trees';

export interface ReadingServices {
  readonly books: BookFinder;
  readonly library: Library;
  readonly sessions: ReadingSessions;
  readonly trees: ReadingTrees;
  readonly completion: ReadingCompletion;
  readonly photoPicker: PhotoPicker;
  readonly photoUploads: MediaUploads;
  readonly clock: Clock;
}

export interface ReadingServicesDependencies {
  readonly api: ApiClient;
  readonly photoPicker: PhotoPicker;
  readonly photoUploads: MediaUploads;
  readonly clock: Clock;
}

export const BOOK_PHOTO: PhotoPickOptions = { squareCrop: false, reencodeAsJpeg: false };

export function createReadingServices(dependencies: ReadingServicesDependencies): ReadingServices {
  const { api, photoPicker, photoUploads, clock } = dependencies;

  return {
    books: new HttpBookFinder(api),
    library: new HttpLibrary(api),
    sessions: new HttpReadingSessions(api),
    trees: new HttpReadingTrees(api),
    completion: new HttpReadingCompletion(api),
    photoPicker,
    photoUploads,
    clock,
  };
}
