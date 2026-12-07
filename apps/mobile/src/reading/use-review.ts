import { useCallback, useEffect, useRef, useState } from 'react';
import type { Outcome } from '../auth/outcome';
import type { MessageKey } from '../i18n';
import type { PickedPhoto } from '../media/photo-picker';
import type { StillHere } from '../navigation/use-focus-visit';
import { useAppServices } from '../services/app-services-context';
import { useSubmission } from '../services/use-submission';
import { reviewTextProblem } from './reading-rules';
import { BOOK_PHOTO } from './reading-services';
import type { SavedReview } from './reading-types';
import { useFeedback } from './use-feedback';

export type DraftPhoto =
  | { readonly kind: 'none' }
  | { readonly kind: 'saved'; readonly mediaId: string; readonly uri: string }
  | { readonly kind: 'picked'; readonly photo: PickedPhoto; readonly mediaId: string | undefined };

export interface ReviewFormState {
  readonly rating: number;
  readonly text: string;
  readonly photoUri: string | undefined;
  readonly textProblem: MessageKey | undefined;
  readonly message: string | undefined;
  readonly busy: boolean;
  readonly saving: boolean;
  readonly setRating: (rating: number) => void;
  readonly setText: (text: string) => void;
  readonly pickPhoto: () => Promise<void>;
  readonly removePhoto: () => void;
  readonly submit: (stillHere: StillHere) => Promise<boolean>;
}

type PhotoId = { readonly ok: true; readonly id: string | undefined } | { readonly ok: false };

const NO_PHOTO: DraftPhoto = { kind: 'none' };

export function useReview(readingId: string, saved: SavedReview | undefined): ReviewFormState {
  const { photoPicker, photoUploads, completion } = useAppServices().reading;
  const feedback = useFeedback();
  const operation = useSubmission();
  const [rating, setRating] = useState(saved?.rating ?? 0);
  const [text, setText] = useState(saved?.text ?? '');
  const [photo, setPhoto] = useState<DraftPhoto>(() => savedPhotoOf(saved));
  const [textProblem, setTextProblem] = useState<MessageKey | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const unattached = useRef(new Set<string>());
  const left = useRef(false);

  useEffect(() => {
    const uploads = unattached.current;
    left.current = false;

    return () => {
      left.current = true;
      uploads.forEach((mediaId) => void photoUploads.discard(mediaId));
      uploads.clear();
    };
  }, [photoUploads]);

  const discard = useCallback(
    (mediaId: string | undefined) => {
      if (mediaId === undefined || !unattached.current.delete(mediaId)) {
        return;
      }

      void photoUploads.discard(mediaId);
      setPhoto((current) =>
        current.kind === 'picked' && current.mediaId === mediaId
          ? { ...current, mediaId: undefined }
          : current,
      );
    },
    [photoUploads],
  );

  const settleAttachment = useCallback(
    (mediaId: string | undefined, outcome: Outcome<unknown>) => {
      if (mediaId === undefined || outcome.ok || !refusedByClientError(outcome.problem.status)) {
        return;
      }

      unattached.current.add(mediaId);
      if (left.current) {
        discard(mediaId);
      }
    },
    [discard],
  );

  const pickPhoto = useCallback(
    () =>
      operation.run(async () => {
        feedback.clear();
        const pick = await photoPicker.pick(BOOK_PHOTO);
        if (pick.kind === 'failed' || pick.kind === 'unreadable') {
          feedback.show('reading.errors.photoFailed');

          return;
        }

        if (pick.kind === 'picked') {
          discard(uploadedIdOf(photo));
          setPhoto({ kind: 'picked', photo: pick.photo, mediaId: undefined });
        }
      }),
    [operation, feedback, photoPicker, discard, photo],
  );

  const removePhoto = useCallback(() => {
    if (!operation.busy) {
      discard(uploadedIdOf(photo));
      setPhoto(NO_PHOTO);
    }
  }, [operation.busy, discard, photo]);

  const photoIdOf = useCallback(
    async (draft: DraftPhoto): Promise<PhotoId> => {
      if (draft.kind === 'none') {
        return { ok: true, id: undefined };
      }

      if (draft.kind === 'saved' || draft.mediaId !== undefined) {
        return { ok: true, id: draft.mediaId };
      }

      const outcome = await photoUploads.upload(draft.photo);
      if (!outcome.ok) {
        feedback.showProblem(outcome.problem);

        return { ok: false };
      }

      unattached.current.add(outcome.value.id);
      const uploaded: DraftPhoto = { ...draft, mediaId: outcome.value.id };
      setPhoto((current) => (current === draft ? uploaded : current));

      return { ok: true, id: outcome.value.id };
    },
    [photoUploads, feedback],
  );

  const save = useCallback(
    async (stillHere: StillHere) => {
      const draft = { rating, text, photo };
      feedback.clear();
      const problem = reviewTextProblem(draft.text);
      setTextProblem(problem);
      if (draft.rating === 0) {
        feedback.show('reading.errors.ratingRequired');

        return false;
      }

      if (problem !== undefined) {
        return false;
      }

      const photoId = await photoIdOf(draft.photo);
      if (!photoId.ok) {
        return false;
      }

      if (!stillHere()) {
        discard(photoId.id);

        return false;
      }

      const sent = photoId.id !== undefined && unattached.current.delete(photoId.id);
      const outcome = await completion.review(readingId, {
        rating: draft.rating,
        text: draft.text,
        photoId: photoId.id,
      });
      if (sent) {
        settleAttachment(photoId.id, outcome);
      }
      if (!outcome.ok) {
        feedback.showProblem(outcome.problem);

        return false;
      }

      return true;
    },
    [feedback, rating, text, photo, photoIdOf, completion, readingId, discard, settleAttachment],
  );

  const submit = useCallback(
    async (stillHere: StillHere) => {
      let done = false;
      await operation.run(async () => {
        setSaving(true);
        try {
          done = await save(stillHere);
        } finally {
          setSaving(false);
        }
      });

      return done;
    },
    [operation, save],
  );

  return {
    rating,
    text,
    photoUri: uriOf(photo),
    textProblem,
    message: feedback.message,
    busy: operation.busy,
    saving,
    setRating: (next: number) => {
      if (!operation.busy) {
        setRating(next);
      }
    },
    setText: (next: string) => {
      if (!operation.busy) {
        setText(next);
      }
    },
    pickPhoto,
    removePhoto,
    submit,
  };
}

function savedPhotoOf(saved: SavedReview | undefined): DraftPhoto {
  if (saved?.photo === undefined) {
    return NO_PHOTO;
  }

  return { kind: 'saved', mediaId: saved.photo.mediaId, uri: saved.photo.variants.small.url };
}

function uploadedIdOf(photo: DraftPhoto): string | undefined {
  return photo.kind === 'picked' ? photo.mediaId : undefined;
}

function uriOf(photo: DraftPhoto): string | undefined {
  if (photo.kind === 'none') {
    return undefined;
  }

  return photo.kind === 'saved' ? photo.uri : photo.photo.uri;
}

function refusedByClientError(status: number): boolean {
  return status >= 400 && status < 500;
}
