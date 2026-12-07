import type { ApiProblem } from '../api';
import { messageOf } from '../auth/problem-messages';
import type { MessageKey } from '../i18n';
import { PHOTO_PICKER_FAILED, PHOTO_UNREADABLE } from '../media/photo-picker';

const PROFILE_PROBLEM_MESSAGES: ReadonlyMap<string, MessageKey> = new Map<string, MessageKey>([
  ['handle_taken', 'profile.errors.handleTaken'],
  ['profile_not_found', 'profile.errors.profileNotFound'],
  ['book_not_found', 'profile.errors.bookNotFound'],
  ['media_not_found', 'profile.errors.mediaNotFound'],
  ['media_too_large', 'profile.errors.mediaTooLarge'],
  ['unsupported_media_type', 'profile.errors.unsupportedMedia'],
  ['media_too_many_pixels', 'profile.errors.tooManyPixels'],
  ['media_limit_reached', 'profile.errors.mediaLimit'],
  ['media_upload_busy', 'profile.errors.uploadBusy'],
  ['cannot_follow_self', 'profile.errors.cannotFollowSelf'],
  ['follow_limit_reached', 'profile.errors.followLimit'],
  ['cannot_block_self', 'profile.errors.cannotBlockSelf'],
  ['block_limit_reached', 'profile.errors.blockLimit'],
  ['cannot_report_own_content', 'profile.errors.cannotReportOwn'],
  ['profile_provisioning_unavailable', 'profile.errors.provisioning'],
  ['want_to_read_limit_reached', 'library.errors.limit'],
  [PHOTO_PICKER_FAILED, 'profile.errors.photoPickerFailed'],
  [PHOTO_UNREADABLE, 'profile.errors.photoUnreadable'],
]);

export function profileMessageOf(problem: ApiProblem): MessageKey | undefined {
  return PROFILE_PROBLEM_MESSAGES.get(problem.code) ?? messageOf(problem);
}
