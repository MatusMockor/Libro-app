import { useCallback, useState } from 'react';
import type { MessageKey } from '../i18n';
import type { StillHere } from '../navigation/use-focus-visit';
import { useAppServices } from '../services/app-services-context';
import { useSubmission } from '../services/use-submission';
import { reviewTextProblem } from './reading-rules';
import type { PickedPhoto, SavedReview } from './reading-types';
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
  readonly setRating: (rating: number) => void;
  readonly setText: (text: string) => void;
  readonly pickPhoto: () => Promise<void>;
  readonly removePhoto: () => void;
  readonly submit: (stillHere: StillHere) => Promise<boolean>;
}

type PhotoId = { readonly ok: true; readonly id: string | undefined } | { readonly ok: false };

const NO_PHOTO: DraftPhoto = { kind: 'none' };

export function useReview(readingId: string, saved: SavedReview | undefined): ReviewFormState {
  const { photoLibrary, photoUploads, completion } = useAppServices().reading;
  const feedback = useFeedback();
  const operation = useSubmission();
  const [rating, setRating] = useState(saved?.rating ?? 0);
  const [text, setText] = useState(saved?.text ?? '');
  const [photo, setPhoto] = useState<DraftPhoto>(() => savedPhotoOf(saved));
  const [textProblem, setTextProblem] = useState<MessageKey | undefined>(undefined);

  const pickPhoto = useCallback(
    () =>
      operation.run(async () => {
        feedback.clear();
        const pick = await photoLibrary.pick();
        if (pick.kind === 'failed') {
          feedback.show('reading.errors.photoFailed');

          return;
        }

        if (pick.kind === 'picked') {
          setPhoto({ kind: 'picked', photo: pick.photo, mediaId: undefined });
        }
      }),
    [operation, feedback, photoLibrary],
  );

  const removePhoto = useCallback(() => {
    if (!operation.busy) {
      setPhoto(NO_PHOTO);
    }
  }, [operation.busy]);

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

      const uploaded: DraftPhoto = { ...draft, mediaId: outcome.value };
      setPhoto((current) => (current === draft ? uploaded : current));

      return { ok: true, id: outcome.value };
    },
    [photoUploads, feedback],
  );

  const submit = useCallback(
    async (stillHere: StillHere) => {
      let done = false;
      await operation.run(async () => {
        const draft = { rating, text, photo };
        feedback.clear();
        const problem = reviewTextProblem(draft.text);
        setTextProblem(problem);
        if (draft.rating === 0) {
          feedback.show('reading.errors.ratingRequired');

          return;
        }

        if (problem !== undefined) {
          return;
        }

        const photoId = await photoIdOf(draft.photo);
        if (!photoId.ok || !stillHere()) {
          return;
        }

        const outcome = await completion.review(readingId, {
          rating: draft.rating,
          text: draft.text,
          photoId: photoId.id,
        });
        if (!outcome.ok) {
          feedback.showProblem(outcome.problem);

          return;
        }

        done = true;
      });

      return done;
    },
    [operation, feedback, rating, text, photo, photoIdOf, completion, readingId],
  );

  return {
    rating,
    text,
    photoUri: uriOf(photo),
    textProblem,
    message: feedback.message,
    busy: operation.busy,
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

function uriOf(photo: DraftPhoto): string | undefined {
  if (photo.kind === 'none') {
    return undefined;
  }

  return photo.kind === 'saved' ? photo.uri : photo.photo.uri;
}
