import { Inject, Injectable, Logger } from '@nestjs/common';
import type { BookCandidate, BookCandidateQuery } from '../domain/book-candidate.js';
import { CandidateCache } from './candidate-cache.js';
import {
  CATALOGUE_KEY_REPOSITORY,
  workSourceKeyOf,
  type CatalogueKeyRepository,
  type WorkSourceKey,
} from './catalogue-key-repository.js';
import { CATALOGUE_LANGUAGES } from './catalogue-languages.js';
import { CatalogueSourceUnavailableException } from './catalogue-source-unavailable.exception.js';
import {
  TITLE_SEARCH_SOURCES,
  type TitleSearch,
  type TitleSearchSource,
} from './catalogue-sources.js';
import {
  NO_SOURCE_TO_SEARCH_BOOKS,
  NoActiveCatalogueSourcesException,
} from './no-active-catalogue-sources.exception.js';

export const CANDIDATE_CACHE_TTL_MS = 10 * 60 * 1000;
export const CANDIDATE_CACHE_MAX_ENTRIES = 500;

@Injectable()
export class FindBookCandidatesService {
  private readonly logger = new Logger(FindBookCandidatesService.name);
  private readonly cache = new CandidateCache(CANDIDATE_CACHE_TTL_MS, CANDIDATE_CACHE_MAX_ENTRIES);
  private readonly inFlight = new Map<string, Promise<readonly BookCandidate[]>>();

  constructor(
    @Inject(TITLE_SEARCH_SOURCES) private readonly sources: readonly TitleSearchSource[],
    @Inject(CATALOGUE_LANGUAGES) private readonly languages: readonly string[],
    @Inject(CATALOGUE_KEY_REPOSITORY) private readonly keys: CatalogueKeyRepository,
  ) {}

  async find({ text, limit }: BookCandidateQuery): Promise<BookCandidate[]> {
    if (this.sources.length === 0) {
      throw new NoActiveCatalogueSourcesException(NO_SOURCE_TO_SEARCH_BOOKS);
    }

    const found = await this.searchShared(normalisedQuery(text));
    const missing = await this.missingFromCatalogue(found);

    return missing.slice(0, limit);
  }

  private searchShared(query: string): Promise<readonly BookCandidate[]> {
    const cached = this.cache.get(query);
    if (cached) {
      return Promise.resolve(cached);
    }

    const running = this.inFlight.get(query);
    if (running) {
      return running;
    }

    const search = this.searchSources(query).finally(() => {
      this.inFlight.delete(query);
    });
    this.inFlight.set(query, search);

    return search;
  }

  private async searchSources(query: string): Promise<readonly BookCandidate[]> {
    const answers = await Promise.all(this.sources.map((source) => this.searchOne(source, query)));
    const found = answers.flatMap((answer) => (answer.status === 'found' ? [answer] : []));
    if (found.length === 0) {
      throw new CatalogueSourceUnavailableException();
    }

    const candidates = distinctCandidates(
      found
        .flatMap((answer) => answer.candidates)
        .filter(({ language }) => this.languages.includes(language)),
    );
    if (found.length === answers.length) {
      this.cache.set(query, candidates);
    }

    return candidates;
  }

  private async searchOne(source: TitleSearchSource, query: string): Promise<TitleSearch> {
    const answer = await source.search(query).catch((error: unknown): TitleSearch => ({
      status: 'retryable_error',
      reason: error instanceof Error ? error.name : 'error',
    }));
    if (answer.status === 'retryable_error') {
      this.logger.warn(`Catalogue source ${source.name} failed to search: ${answer.reason}`);
    }

    return answer;
  }

  private async missingFromCatalogue(
    candidates: readonly BookCandidate[],
  ): Promise<BookCandidate[]> {
    const sourceKeys = candidates.flatMap(({ source, workExternalId }): WorkSourceKey[] =>
      workExternalId === null ? [] : [{ source, externalId: workExternalId }],
    );
    const [isbns, workSources] = await Promise.all([
      this.keys.knownIsbns(candidates.map(({ isbn13 }) => isbn13)),
      this.keys.knownWorkSources(sourceKeys),
    ]);

    return candidates.filter(
      ({ source, workExternalId, isbn13 }) =>
        !isbns.has(isbn13) &&
        (workExternalId === null ||
          !workSources.has(workSourceKeyOf({ source, externalId: workExternalId }))),
    );
  }
}

function normalisedQuery(text: string): string {
  return text.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
}

function distinctCandidates(candidates: readonly BookCandidate[]): BookCandidate[] {
  const seen = new Set<string>();

  return candidates.filter(({ source, workExternalId, isbn13 }) => {
    const keys = [
      `isbn/${isbn13}`,
      ...(workExternalId === null ? [] : [workSourceKeyOf({ source, externalId: workExternalId })]),
    ];
    if (keys.some((key) => seen.has(key))) {
      return false;
    }

    keys.forEach((key) => seen.add(key));
    return true;
  });
}
