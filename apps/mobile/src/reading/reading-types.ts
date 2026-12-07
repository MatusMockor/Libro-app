import type { components } from '@libro/contracts';

export type ReadingSession = components['schemas']['ReadingSession'];

export type SessionStatus = ReadingSession['status'];

export type MarkedPartKind = components['schemas']['MarkPart']['kind'];

export type Checkpoint = components['schemas']['Checkpoint'];

export type MarkedPart = components['schemas']['MarkedPart'];

export type PartToMark = components['schemas']['MarkPart'];

export type ReadingTree = components['schemas']['ReadingTree'];

export type BookSummary = components['schemas']['BookSearch']['items'][number];

export interface BookPage {
  readonly items: readonly BookSummary[];
  readonly nextOffset: number | null;
}

export type ReviewPhoto = components['schemas']['ReviewPhoto'];

export interface SavedReview {
  readonly rating: number;
  readonly text: string;
  readonly photo: ReviewPhoto | undefined;
}

export interface ReviewDraft {
  readonly rating: number;
  readonly text: string;
  readonly photoId: string | undefined;
}

export interface PickedPhoto {
  readonly uri: string;
  readonly fileName: string;
  readonly mimeType: string;
}

export const MARKED_PART_KINDS: readonly MarkedPartKind[] = ['good', 'slow', 'skipped'];
