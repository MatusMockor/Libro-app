import { Inject, Injectable } from '@nestjs/common';
import { BOOK_CATALOGUE, BookNotFoundException, type BookCatalogue } from '../../books/index.js';
import { MAX_WANT_TO_READ } from '../domain/want-to-read.js';
import { WantToReadLimitReachedException } from './want-to-read-limit-reached.exception.js';
import { WANT_TO_READ_REPOSITORY, type WantToReadRepository } from './want-to-read-repository.js';

@Injectable()
export class WantToReadService {
  constructor(
    @Inject(WANT_TO_READ_REPOSITORY) private readonly wanted: WantToReadRepository,
    @Inject(BOOK_CATALOGUE) private readonly catalogue: BookCatalogue,
  ) {}

  async add(userId: string, workId: string): Promise<void> {
    if (!(await this.catalogue.workExists(workId))) {
      throw new BookNotFoundException(workId);
    }

    const outcome = await this.wanted.add({ userId, workId, limit: MAX_WANT_TO_READ });
    if (outcome === 'limit_reached') {
      throw new WantToReadLimitReachedException(MAX_WANT_TO_READ);
    }
  }

  remove(userId: string, workId: string): Promise<void> {
    return this.wanted.remove(userId, workId);
  }
}
