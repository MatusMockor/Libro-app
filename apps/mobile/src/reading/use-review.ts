import { useCallback, useState } from 'react';
import type { MessageKey } from '../i18n';
import { useAppServices } from '../services/app-services-context';
import { useSubmission } from '../services/use-submission';
import { reviewTextProblem } from './reading-rules';
import type { PickedPhoto } from './reading-types';
import { useFeedback } from './use-feedback';

interface AttachedPhoto {
  readonly photo: PickedPhoto;
  readonly mediaId: string | undefined;
}

export interface ReviewFormState {
  readonly rating: number;
  readonly text: string;
  readonly photo: PickedPhoto | undefined;
  readonly textProblem: MessageKey | undefined;
  readonly message: string | undefined;
  readonly busy: boolean;
  readonly setRating: (rating: number) => void;
  readonly setText: (text: string) => void;
  readonly pickPhoto: () => Promise<void>;
  readonly removePhoto: () => void;
  readonly submit: () => Promise<boolean>;
}

export function useReview(readingId: string): ReviewFormState {
  const { photoLibrary, photoUploads, completion } = useAppServices().reading;
  const feedback = useFeedback();
  const submission = useSubmission();
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  const [attached, setAttached] = useState<AttachedPhoto | undefined>(undefined);
  const [textProblem, setTextProblem] = useState<MessageKey | undefined>(undefined);

  const pickPhoto = useCallback(async () => {
    feedback.clear();
    const pick = await photoLibrary.pick();
    if (pick.kind === 'failed') {
      feedback.show('reading.errors.photoFailed');

      return;
    }

    if (pick.kind === 'picked') {
      setAttached({ photo: pick.photo, mediaId: undefined });
    }
  }, [feedback, photoLibrary]);

  const removePhoto = useCallback(() => {
    setAttached(undefined);
  }, []);

  const uploadedPhotoId = useCallback(async (): Promise<
    { readonly ok: true; readonly id: string | undefined } | { readonly ok: false }
  > => {
    if (attached === undefined || attached.mediaId !== undefined) {
      return { ok: true, id: attached?.mediaId };
    }

    const outcome = await photoUploads.upload(attached.photo);
    if (!outcome.ok) {
      feedback.showProblem(outcome.problem);

      return { ok: false };
    }

    setAttached({ photo: attached.photo, mediaId: outcome.value });

    return { ok: true, id: outcome.value };
  }, [attached, photoUploads, feedback]);

  const submit = useCallback(async () => {
    let saved = false;
    await submission.run(async () => {
      feedback.clear();
      const problem = reviewTextProblem(text);
      setTextProblem(problem);
      if (rating === 0) {
        feedback.show('reading.errors.ratingRequired');

        return;
      }

      if (problem !== undefined) {
        return;
      }

      const photo = await uploadedPhotoId();
      if (!photo.ok) {
        return;
      }

      const outcome = await completion.review(readingId, { rating, text, photoId: photo.id });
      if (!outcome.ok) {
        feedback.showProblem(outcome.problem);

        return;
      }

      saved = true;
    });

    return saved;
  }, [submission, feedback, text, rating, uploadedPhotoId, completion, readingId]);

  return {
    rating,
    text,
    photo: attached?.photo,
    textProblem,
    message: feedback.message,
    busy: submission.busy,
    setRating,
    setText,
    pickPhoto,
    removePhoto,
    submit,
  };
}
