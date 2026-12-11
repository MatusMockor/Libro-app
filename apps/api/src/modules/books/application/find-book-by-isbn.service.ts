import { Inject, Injectable, Logger } from '@nestjs/common';
import { relevantRecord } from '../domain/catalogue-record.js';
import type { Work } from '../domain/work.js';
import { CatalogueRecordStoreService } from './catalogue-record-store.service.js';
import { CATALOGUE_LANGUAGES } from './catalogue-languages.js';
import { CatalogueSourceUnavailableException } from './catalogue-source-unavailable.exception.js';
import {
  ISBN_LOOKUP_SOURCES,
  type IsbnLookup,
  type IsbnLookupSource,
} from './catalogue-sources.js';
import { IsbnNotFoundException } from './isbn-not-found.exception.js';
import { NoActiveCatalogueSourcesException } from './no-active-catalogue-sources.exception.js';
import { WORK_REPOSITORY, type WorkRepository } from './work-repository.js';

@Injectable()
export class FindBookByIsbnService {
  private readonly logger = new Logger(FindBookByIsbnService.name);
  private readonly inFlight = new Map<string, Promise<Work>>();

  constructor(
    @Inject(WORK_REPOSITORY) private readonly works: WorkRepository,
    @Inject(ISBN_LOOKUP_SOURCES) private readonly sources: readonly IsbnLookupSource[],
    @Inject(CATALOGUE_LANGUAGES) private readonly languages: readonly string[],
    private readonly store: CatalogueRecordStoreService,
  ) {}

  find(isbn13: string): Promise<Work> {
    const running = this.inFlight.get(isbn13);
    if (running) {
      return running;
    }

    const lookup = this.findOnce(isbn13).finally(() => {
      this.inFlight.delete(isbn13);
    });
    this.inFlight.set(isbn13, lookup);

    return lookup;
  }

  private async findOnce(isbn13: string): Promise<Work> {
    const known = await this.works.findByIsbn13(isbn13);
    if (known) {
      return known;
    }

    if (this.sources.length === 0) {
      throw new NoActiveCatalogueSourcesException();
    }

    return this.fetchFromSources(isbn13);
  }

  private async fetchFromSources(isbn13: string): Promise<Work> {
    let unavailable = false;
    for (const source of this.sources) {
      const lookup = await this.lookup(source, isbn13);
      if (lookup.status === 'retryable_error') {
        this.logger.warn(`Catalogue source ${source.name} failed: ${lookup.reason}`);
        unavailable = true;
        continue;
      }

      const work = lookup.status === 'found' ? await this.storeFound(lookup, isbn13) : undefined;
      if (work) {
        return work;
      }
    }

    if (unavailable) {
      throw new CatalogueSourceUnavailableException();
    }

    throw new IsbnNotFoundException(isbn13);
  }

  private async lookup(source: IsbnLookupSource, isbn13: string): Promise<IsbnLookup> {
    try {
      return await source.lookup(isbn13);
    } catch (error) {
      return { status: 'retryable_error', reason: error instanceof Error ? error.name : 'error' };
    }
  }

  private async storeFound(
    lookup: Extract<IsbnLookup, { status: 'found' }>,
    isbn13: string,
  ): Promise<Work | undefined> {
    const relevance = relevantRecord(lookup.record, this.languages);
    const covers =
      relevance.relevant && relevance.record.editions.some((edition) => edition.isbn13 === isbn13);
    if (!relevance.relevant || !covers) {
      return undefined;
    }

    await this.store.store(relevance.record);

    return this.works.findByIsbn13(isbn13);
  }
}
