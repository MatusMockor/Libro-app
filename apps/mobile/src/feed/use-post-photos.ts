import { useCallback, useEffect, useRef, useState } from 'react';
import type { ApiProblem } from '../api';
import { clientProblem, failed, succeeded, type Outcome } from '../auth/outcome';
import { PHOTO_PICKER_FAILED, PHOTO_UNREADABLE, type PickedPhoto } from '../media/photo-picker';
import { useAppServices } from '../services/app-services-context';
import { MAX_POST_PHOTOS, POST_PHOTO } from './posts';

const MEDIA_NOT_FOUND = 'media_not_found';

interface DraftPostPhoto {
  readonly key: string;
  readonly photo: PickedPhoto;
  readonly mediaId: string | undefined;
}

export interface PostPhotoView {
  readonly key: string;
  readonly uri: string;
}

export interface PostPhotos {
  readonly photos: readonly PostPhotoView[];
  readonly canAdd: boolean;
  readonly pick: () => Promise<ApiProblem | undefined>;
  readonly remove: (key: string) => void;
  readonly upload: () => Promise<Outcome<readonly string[]>>;
  readonly carry: <T>(
    mediaIds: readonly string[],
    request: () => Promise<Outcome<T>>,
  ) => Promise<Outcome<T>>;
  readonly left: () => boolean;
}

export function usePostPhotos(): PostPhotos {
  const { photoPicker, photoUploads } = useAppServices().home;
  const [photos, setPhotos] = useState<readonly DraftPostPhoto[]>([]);
  const unattached = useRef(new Set<string>());
  const gone = useRef(false);
  const nextKey = useRef(0);

  useEffect(() => {
    const uploads = unattached.current;
    gone.current = false;

    return () => {
      gone.current = true;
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
      setPhotos((current) =>
        current.map((draft) =>
          draft.mediaId === mediaId ? { ...draft, mediaId: undefined } : draft,
        ),
      );
    },
    [photoUploads],
  );

  const pick = useCallback(async (): Promise<ApiProblem | undefined> => {
    if (photos.length >= MAX_POST_PHOTOS) {
      return undefined;
    }

    const result = await photoPicker.pick(POST_PHOTO);
    if (result.kind === 'failed') {
      return clientProblem(PHOTO_PICKER_FAILED);
    }

    if (result.kind === 'unreadable') {
      return clientProblem(PHOTO_UNREADABLE);
    }

    if (result.kind === 'cancelled') {
      return undefined;
    }

    nextKey.current += 1;
    const draft: DraftPostPhoto = {
      key: `photo-${String(nextKey.current)}`,
      photo: result.photo,
      mediaId: undefined,
    };
    setPhotos((current) => (current.length >= MAX_POST_PHOTOS ? current : [...current, draft]));

    return undefined;
  }, [photoPicker, photos.length]);

  const remove = useCallback(
    (key: string) => {
      discard(photos.find((draft) => draft.key === key)?.mediaId);
      setPhotos((current) => current.filter((draft) => draft.key !== key));
    },
    [discard, photos],
  );

  const uploadOne = useCallback(
    async (draft: DraftPostPhoto): Promise<Outcome<string>> => {
      if (draft.mediaId !== undefined) {
        return succeeded(draft.mediaId);
      }

      const outcome = await photoUploads.upload(draft.photo);
      if (!outcome.ok) {
        return outcome;
      }

      const mediaId = outcome.value.id;
      unattached.current.add(mediaId);
      if (gone.current) {
        discard(mediaId);

        return succeeded(mediaId);
      }

      setPhotos((current) =>
        current.map((entry) => (entry.key === draft.key ? { ...entry, mediaId } : entry)),
      );

      return succeeded(mediaId);
    },
    [photoUploads, discard],
  );

  const upload = useCallback(async (): Promise<Outcome<readonly string[]>> => {
    const mediaIds: string[] = [];
    for (const draft of photos) {
      const outcome = await uploadOne(draft);
      if (!outcome.ok) {
        return failed(outcome.problem);
      }

      mediaIds.push(outcome.value);
    }

    return succeeded(mediaIds);
  }, [photos, uploadOne]);

  const carry = useCallback(
    async <T>(
      mediaIds: readonly string[],
      request: () => Promise<Outcome<T>>,
    ): Promise<Outcome<T>> => {
      const sent = mediaIds.filter((mediaId) => unattached.current.delete(mediaId));
      const outcome = await request();
      if (outcome.ok || !refusedByClientError(outcome.problem.status)) {
        return outcome;
      }

      sent.forEach((mediaId) => unattached.current.add(mediaId));
      if (gone.current || outcome.problem.code === MEDIA_NOT_FOUND) {
        sent.forEach(discard);
      }

      return outcome;
    },
    [discard],
  );

  const left = useCallback(() => gone.current, []);

  return {
    photos: photos.map((draft) => ({ key: draft.key, uri: draft.photo.uri })),
    canAdd: photos.length < MAX_POST_PHOTOS,
    pick,
    remove,
    upload,
    carry,
    left,
  };
}

function refusedByClientError(status: number): boolean {
  return status >= 400 && status < 500;
}
