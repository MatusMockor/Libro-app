import type { ApiProblem } from '../api';

export type NotFoundCodes = ReadonlySet<string>;

export const PROFILE_NOT_FOUND: NotFoundCodes = new Set(['profile_not_found', 'reading_not_found']);

export const CLUB_EVENT_NOT_FOUND: NotFoundCodes = new Set(['club_event_not_found']);

export const READING_SESSION_NOT_FOUND: NotFoundCodes = new Set(['reading_session_not_found']);

export function isNotFound(problem: ApiProblem, codes: NotFoundCodes = PROFILE_NOT_FOUND): boolean {
  return codes.has(problem.code);
}
