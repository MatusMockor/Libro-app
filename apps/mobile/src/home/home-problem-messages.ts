import { APP_UPDATE_REQUIRED, SESSION_CHANGED, type ApiProblem } from '../api';
import { t, type MessageKey } from '../i18n';
import { PHOTO_PICKER_FAILED, PHOTO_UNREADABLE } from '../media/photo-picker';

const SILENT_PROBLEMS: ReadonlySet<string> = new Set([APP_UPDATE_REQUIRED, SESSION_CHANGED]);

const PROBLEM_MESSAGES: ReadonlyMap<string, MessageKey> = new Map<string, MessageKey>([
  ['network_unavailable', 'home.errors.network'],
  ['too_many_requests', 'home.errors.tooManyRequests'],
  ['validation_failed', 'home.errors.validationFailed'],
  ['reading_session_not_found', 'home.errors.sessionNotFound'],
  ['reading_session_already_open', 'home.errors.sessionAlreadyOpen'],
  ['cannot_join_own_session', 'home.errors.cannotJoinOwnSession'],
  ['reading_session_ended', 'home.errors.sessionEnded'],
  ['removed_from_group', 'home.errors.removedFromGroup'],
  ['group_full', 'home.errors.groupFull'],
  ['not_in_group', 'home.errors.notInGroup'],
  ['club_event_not_found', 'events.errors.notFound'],
  ['club_event_cancelled', 'events.errors.cancelled'],
  ['club_event_ended', 'events.errors.ended'],
  ['club_event_full', 'events.errors.full'],
  ['post_not_found', 'feed.errors.postNotFound'],
  ['post_limit_reached', 'feed.errors.postLimitReached'],
  ['book_not_found', 'feed.errors.bookNotFound'],
  ['reading_not_found', 'feed.errors.readingNotFound'],
  ['cannot_encourage_own_reading', 'feed.errors.ownReading'],
  ['reading_finished', 'feed.errors.readingFinished'],
  ['reading_not_finished', 'feed.errors.readingNotFinished'],
  ['insight_limit_reached', 'feed.errors.insightLimitReached'],
  ['cannot_report_own_content', 'feed.errors.ownContent'],
  ['media_not_found', 'feed.errors.mediaNotFound'],
  ['media_too_large', 'feed.errors.mediaTooLarge'],
  ['unsupported_media_type', 'feed.errors.unsupportedMedia'],
  ['media_too_many_pixels', 'feed.errors.tooManyPixels'],
  ['media_limit_reached', 'feed.errors.mediaLimit'],
  ['media_upload_busy', 'feed.errors.uploadBusy'],
  [PHOTO_PICKER_FAILED, 'feed.errors.photoPickerFailed'],
  [PHOTO_UNREADABLE, 'feed.errors.photoUnreadable'],
]);

export function homeMessageOf(problem: ApiProblem): string | undefined {
  if (SILENT_PROBLEMS.has(problem.code)) {
    return undefined;
  }

  return t(PROBLEM_MESSAGES.get(problem.code) ?? 'home.errors.unexpected');
}
