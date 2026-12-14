import { APP_UPDATE_REQUIRED, SESSION_CHANGED, type ApiProblem } from '../api';
import type { MessageKey } from '../i18n';

const SILENT_PROBLEMS: ReadonlySet<string> = new Set([APP_UPDATE_REQUIRED, SESSION_CHANGED]);

const CANDIDATES_OFF: ReadonlySet<string> = new Set(['no_active_catalogue_sources', 'not_found']);

const SEARCH_PROBLEMS: ReadonlyMap<string, MessageKey> = new Map<string, MessageKey>([
  ['catalogue_source_unavailable', 'books.candidates.errors.unavailable'],
  ['too_many_requests', 'books.candidates.errors.tooManyRequests'],
  ['network_unavailable', 'books.candidates.errors.network'],
]);

const ADOPT_PROBLEMS: ReadonlyMap<string, MessageKey> = new Map<string, MessageKey>([
  ['book_not_found', 'books.candidates.errors.notAdded'],
  ['catalogue_source_unavailable', 'books.candidates.errors.unavailable'],
  ['no_active_catalogue_sources', 'books.candidates.errors.unavailable'],
  ['catalogue_write_conflict', 'books.candidates.errors.conflict'],
  ['too_many_requests', 'books.candidates.errors.tooManyRequests'],
  ['network_unavailable', 'books.candidates.errors.network'],
]);

export function candidatesAreOff(problem: ApiProblem): boolean {
  return CANDIDATES_OFF.has(problem.code);
}

export function candidateSearchMessage(problem: ApiProblem): MessageKey | undefined {
  if (SILENT_PROBLEMS.has(problem.code)) {
    return undefined;
  }

  return SEARCH_PROBLEMS.get(problem.code) ?? 'books.candidates.errors.searchFailed';
}

export function candidateAdoptMessage(problem: ApiProblem): MessageKey | undefined {
  if (SILENT_PROBLEMS.has(problem.code)) {
    return undefined;
  }

  return ADOPT_PROBLEMS.get(problem.code) ?? 'books.candidates.errors.adoptFailed';
}
