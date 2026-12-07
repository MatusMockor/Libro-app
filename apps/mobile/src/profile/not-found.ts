import type { ApiProblem } from '../api';

const NOT_FOUND_CODES: ReadonlySet<string> = new Set(['profile_not_found', 'reading_not_found']);

export function isNotFound(problem: ApiProblem): boolean {
  return NOT_FOUND_CODES.has(problem.code);
}
