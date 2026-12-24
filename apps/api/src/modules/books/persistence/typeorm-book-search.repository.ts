import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository, type SelectQueryBuilder } from 'typeorm';
import type { BookSearchRepository } from '../application/book-search-repository.js';
import type { BookSearch, WorkSummary } from '../domain/book-search.js';
import { EditionEntity } from './edition.entity.js';
import { WorkSearchEntity } from './work-search.entity.js';
import { WorkEntity } from './work.entity.js';
import { toWorkSummary } from './work.mapper.js';

const MAX_SEARCH_TOKENS = 5;
const MAX_CANDIDATES_PER_SOURCE = 1000;

const WHITESPACE = /\s+/;
const DIACRITICS = /\p{M}/gu;
const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;
const INDEXED_INSIDE_WORDS = /[\p{L}\p{N}]{3}/u;

interface FoundWork {
  readonly workId: string;
}

interface SearchToken {
  readonly text: string;
  readonly folded: string;
}

@Injectable()
export class TypeOrmBookSearchRepository implements BookSearchRepository {
  constructor(
    @InjectRepository(WorkSearchEntity)
    private readonly searchRows: Repository<WorkSearchEntity>,
    @InjectRepository(EditionEntity) private readonly editions: Repository<EditionEntity>,
    @InjectRepository(WorkEntity) private readonly works: Repository<WorkEntity>,
  ) {}

  async search(search: BookSearch): Promise<WorkSummary[]> {
    const candidateIds = await this.candidateIds(search);
    if (candidateIds.length === 0) {
      return [];
    }

    return this.summariesOf(await this.bestMatches(candidateIds, search));
  }

  private async candidateIds({ text, isbn13 }: BookSearch): Promise<string[]> {
    const found = await Promise.all([
      this.worksWithTitlePrefix(text),
      this.worksWithEveryToken(distinctTokens(text)),
      this.worksWithIsbn(isbn13),
    ]);

    return [...new Set(found.flat())];
  }

  private worksWithTitlePrefix(text: string): Promise<string[]> {
    return idsOf(
      this.searchRows
        .createQueryBuilder('search')
        .select('search.workId', 'workId')
        .where(`search.title LIKE ${literalPattern(':text')} || '%'`, { text })
        .orderBy('search.title')
        .addOrderBy('search.workId')
        .limit(MAX_CANDIDATES_PER_SOURCE),
    );
  }

  private async worksWithEveryToken(tokens: readonly SearchToken[]): Promise<string[]> {
    if (!tokens.some(({ folded }) => LETTER_OR_DIGIT.test(folded))) {
      return [];
    }

    const beforeToken = tokens.some(({ folded }) => INDEXED_INSIDE_WORDS.test(folded)) ? '%' : '% ';
    const query = this.searchRows
      .createQueryBuilder('search')
      .select('search.workId', 'workId')
      .limit(MAX_CANDIDATES_PER_SOURCE);
    for (const [index, { text }] of tokens.entries()) {
      const token = `token${String(index)}`;
      query.andWhere(
        `search.document LIKE '${beforeToken}' || ${literalPattern(`:${token}`)} || '%'`,
        { [token]: text },
      );
    }

    return idsOf(query);
  }

  private async worksWithIsbn(isbn13: string | null): Promise<string[]> {
    if (isbn13 === null) {
      return [];
    }

    return idsOf(
      this.editions
        .createQueryBuilder('edition')
        .select('edition.work_id', 'workId')
        .where({ isbn13 }),
    );
  }

  private bestMatches(
    candidateIds: readonly string[],
    { text, limit, offset }: BookSearch,
  ): Promise<string[]> {
    return idsOf(
      this.searchRows
        .createQueryBuilder('search')
        .select('search.workId', 'workId')
        .addSelect(
          'word_similarity(books.search_normalise(:text), search.document)',
          'document_score',
        )
        .addSelect('similarity(books.search_normalise(:text), search.title)', 'title_score')
        .where('search.workId = ANY (:candidateIds)', { candidateIds, text })
        .orderBy('document_score', 'DESC')
        .addOrderBy('title_score', 'DESC')
        .addOrderBy('search.title')
        .addOrderBy('search.workId')
        .limit(limit)
        .offset(offset),
    );
  }

  private async summariesOf(workIds: readonly string[]): Promise<WorkSummary[]> {
    if (workIds.length === 0) {
      return [];
    }

    const works = await this.works.find({
      where: { id: In([...workIds]) },
      relations: { workAuthors: { author: true } },
    });
    const byId = new Map(works.map((work) => [work.id, toWorkSummary(work)]));

    return workIds.flatMap((workId) => byId.get(workId) ?? []);
  }
}

async function idsOf<T extends object>(query: SelectQueryBuilder<T>): Promise<string[]> {
  const found = await query.getRawMany<FoundWork>();

  return found.map(({ workId }) => workId);
}

function literalPattern(parameter: string): string {
  return String.raw`regexp_replace(books.search_normalise(${parameter}), '([\\%_])', '\\\1', 'g')`;
}

function distinctTokens(text: string): SearchToken[] {
  const byFolded = new Map<string, SearchToken>();
  for (const token of text.trim().split(WHITESPACE)) {
    const folded = token.normalize('NFKD').replace(DIACRITICS, '').toLowerCase();
    if (!byFolded.has(folded)) {
      byFolded.set(folded, { text: token, folded });
    }
  }

  return [...byFolded.values()].slice(0, MAX_SEARCH_TOKENS);
}
