import type { ApiClient } from '../api';
import type { Clock } from '../auth/clock';
import { HttpBookFinder, type BookFinder } from './book-finder';
import { HttpLibrary, type Library } from './library';
import { HttpPhotoUploads, type PhotoLibrary, type PhotoUploads } from './photos';
import { HttpReadingCompletion, type ReadingCompletion } from './reading-completion';
import { HttpReadingSessions, type ReadingSessions } from './reading-sessions';
import { HttpReadingTrees, type ReadingTrees } from './reading-trees';

export interface ReadingServices {
  readonly books: BookFinder;
  readonly library: Library;
  readonly sessions: ReadingSessions;
  readonly trees: ReadingTrees;
  readonly completion: ReadingCompletion;
  readonly photoLibrary: PhotoLibrary;
  readonly photoUploads: PhotoUploads;
  readonly clock: Clock;
}

export interface ReadingServicesDependencies {
  readonly api: ApiClient;
  readonly photoLibrary: PhotoLibrary;
  readonly clock: Clock;
}

export const UNAVAILABLE_PHOTO_LIBRARY: PhotoLibrary = {
  pick: () => Promise.resolve({ kind: 'failed' }),
  fileOf: () => new Blob([]),
};

export function createReadingServices(dependencies: ReadingServicesDependencies): ReadingServices {
  const { api, photoLibrary, clock } = dependencies;

  return {
    books: new HttpBookFinder(api),
    library: new HttpLibrary(api),
    sessions: new HttpReadingSessions(api),
    trees: new HttpReadingTrees(api),
    completion: new HttpReadingCompletion(api),
    photoLibrary,
    photoUploads: new HttpPhotoUploads(api, photoLibrary),
    clock,
  };
}
