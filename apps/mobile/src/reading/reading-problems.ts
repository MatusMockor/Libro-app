import { APP_UPDATE_REQUIRED, SESSION_CHANGED, type ApiProblem } from '../api';
import { t, type MessageKey } from '../i18n';

const SILENT_PROBLEMS: ReadonlySet<string> = new Set([APP_UPDATE_REQUIRED, SESSION_CHANGED]);

const STALE_SESSION_PROBLEMS: ReadonlySet<string> = new Set([
  'invalid_session_transition',
  'reading_session_not_active',
  'reading_session_ended',
]);

const READING_PROBLEMS: ReadonlyMap<string, MessageKey> = new Map<string, MessageKey>([
  ['book_not_found', 'reading.errors.bookNotFound'],
  ['reading_session_not_found', 'reading.errors.sessionNotFound'],
  ['reading_session_already_open', 'reading.errors.sessionClosedMeanwhile'],
  ['invalid_session_transition', 'reading.errors.invalidTransition'],
  ['reading_session_not_active', 'reading.errors.sessionNotActive'],
  ['reading_session_ended', 'reading.errors.sessionEnded'],
  ['reading_session_limit_reached', 'reading.errors.limitReached'],
  ['reading_not_found', 'reading.errors.readingNotFound'],
  ['reading_session_open', 'reading.errors.readingSessionOpen'],
  ['reading_not_finished', 'reading.errors.readingNotFinished'],
  ['media_too_large', 'reading.errors.mediaTooLarge'],
  ['unsupported_media_type', 'reading.errors.unsupportedMedia'],
  ['media_too_many_pixels', 'reading.errors.tooManyPixels'],
  ['media_limit_reached', 'reading.errors.mediaLimit'],
  ['media_upload_busy', 'reading.errors.uploadBusy'],
  ['media_not_found', 'reading.errors.mediaNotFound'],
  ['tree_engine_version_unavailable', 'reading.errors.treeUnavailable'],
  ['validation_failed', 'reading.errors.validation'],
  ['network_unavailable', 'reading.errors.network'],
  ['too_many_requests', 'reading.errors.tooManyRequests'],
]);

export function readingProblemMessage(problem: ApiProblem): MessageKey | undefined {
  if (SILENT_PROBLEMS.has(problem.code)) {
    return undefined;
  }

  return READING_PROBLEMS.get(problem.code) ?? 'reading.errors.unexpected';
}

export function isStaleSession(problem: ApiProblem): boolean {
  return STALE_SESSION_PROBLEMS.has(problem.code);
}

export function readingProblemText(problem: ApiProblem): string | undefined {
  const key = readingProblemMessage(problem);

  return key === undefined ? undefined : t(key);
}
