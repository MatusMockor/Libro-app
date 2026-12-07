import { Inject, Injectable } from '@nestjs/common';
import { BOOK_CATALOGUE, BookNotFoundException, type BookCatalogue } from '../../books/index.js';
import { MEDIA_LIBRARY, MediaNotFoundException, type MediaLibrary } from '../../media/index.js';
import type { ClubEventChanges } from '../domain/club-event.js';

type ReferencedInputs = Pick<ClubEventChanges, 'workId' | 'photoMediaId'>;

@Injectable()
export class ClubEventInputsService {
  constructor(
    @Inject(BOOK_CATALOGUE) private readonly catalogue: BookCatalogue,
    @Inject(MEDIA_LIBRARY) private readonly media: MediaLibrary,
  ) {}

  async ensureValid(managerId: string, { workId, photoMediaId }: ReferencedInputs): Promise<void> {
    await this.ensureWork(workId);
    await this.ensurePhotoOwned(managerId, photoMediaId);
  }

  private async ensureWork(workId: string | null | undefined): Promise<void> {
    if (!workId || (await this.catalogue.workExists(workId))) {
      return;
    }

    throw new BookNotFoundException(workId);
  }

  private async ensurePhotoOwned(
    managerId: string,
    mediaId: string | null | undefined,
  ): Promise<void> {
    if (!mediaId || (await this.media.findOwned(managerId, mediaId))) {
      return;
    }

    throw new MediaNotFoundException(mediaId);
  }
}
