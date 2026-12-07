import { useCallback, useEffect, useRef, useState } from 'react';
import { SESSION_CHANGED, type ApiProblem } from '../api';
import { clientProblem, failed, succeeded, type Outcome } from '../auth/outcome';
import { PHOTO_PICKER_FAILED, PHOTO_UNREADABLE, type PickedPhoto } from '../media/photo-picker';
import type { StillHere } from '../navigation/use-focus-visit';
import { useAppServices } from '../services/app-services-context';
import type { PhotoUploadScope, PostCreation } from './post-photo-uploads';
import { MAX_POST_PHOTOS, POST_PHOTO } from './posts';

const MEDIA_NOT_FOUND = 'media_not_found';

interface UploadedPhoto {
  readonly mediaId: string;
  readonly scope: PhotoUploadScope;
}

interface DraftPostPhoto {
  readonly key: string;
  readonly photo: PickedPhoto;
  readonly uploaded: UploadedPhoto | undefined;
}

export interface PostPhotoView {
  readonly key: string;
  readonly uri: string;
}

export type SendPost<T> = (photoIds: readonly string[], posts: PostCreation) => Promise<Outcome<T>>;

export interface PostPhotos {
  readonly photos: readonly PostPhotoView[];
  readonly canAdd: boolean;
  readonly pick: () => Promise<ApiProblem | undefined>;
  readonly remove: (key: string) => void;
  readonly publish: <T>(stillHere: StillHere, send: SendPost<T>) => Promise<Outcome<T> | undefined>;
}

export function usePostPhotos(): PostPhotos {
  const { photoPicker, photoUploads } = useAppServices().home;
  const [photos, setPhotos] = useState<readonly DraftPostPhoto[]>([]);
  const unattached = useRef(new Map<string, PhotoUploadScope>());
  const gone = useRef(false);
  const nextKey = useRef(0);

  useEffect(() => {
    const uploads = unattached.current;
    gone.current = false;

    return () => {
      gone.current = true;
      uploads.forEach((scope, mediaId) => {
        scope.discard(mediaId);
      });
      uploads.clear();
    };
  }, []);

  const forget = useCallback((mediaIds: readonly string[]) => {
    setPhotos((current) =>
      current.map((draft) =>
        draft.uploaded !== undefined && mediaIds.includes(draft.uploaded.mediaId)
          ? { ...draft, uploaded: undefined }
          : draft,
      ),
    );
  }, []);

  const discard = useCallback((mediaId: string | undefined) => {
    const scope = mediaId === undefined ? undefined : unattached.current.get(mediaId);
    if (mediaId === undefined || scope === undefined) {
      return;
    }

    unattached.current.delete(mediaId);
    scope.discard(mediaId);
    setPhotos((current) =>
      current.map((draft) =>
        draft.uploaded?.mediaId === mediaId ? { ...draft, uploaded: undefined } : draft,
      ),
    );
  }, []);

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
      uploaded: undefined,
    };
    setPhotos((current) => (current.length >= MAX_POST_PHOTOS ? current : [...current, draft]));

    return undefined;
  }, [photoPicker, photos.length]);

  const remove = useCallback(
    (key: string) => {
      discard(photos.find((draft) => draft.key === key)?.uploaded?.mediaId);
      setPhotos((current) => current.filter((draft) => draft.key !== key));
    },
    [discard, photos],
  );

  const uploadOne = useCallback(
    async (draft: DraftPostPhoto, scope: PhotoUploadScope): Promise<Outcome<string>> => {
      if (draft.uploaded?.scope.isCurrent() === true) {
        return succeeded(draft.uploaded.mediaId);
      }

      const outcome = await scope.upload(draft.photo);
      if (!outcome.ok) {
        return outcome;
      }

      const mediaId = outcome.value.id;
      unattached.current.set(mediaId, scope);
      if (gone.current) {
        discard(mediaId);

        return succeeded(mediaId);
      }

      setPhotos((current) =>
        current.map((entry) =>
          entry.key === draft.key ? { ...entry, uploaded: { mediaId, scope } } : entry,
        ),
      );

      return succeeded(mediaId);
    },
    [discard],
  );

  const carry = useCallback(
    async <T>(
      scope: PhotoUploadScope,
      mediaIds: readonly string[],
      send: SendPost<T>,
    ): Promise<Outcome<T>> => {
      if (!scope.isCurrent()) {
        return failed(clientProblem(SESSION_CHANGED));
      }

      const sent = takeUnattached(unattached.current, mediaIds);
      const outcome = await send(mediaIds, { create: (post) => scope.createPost(post) });
      if (outcome.ok || !refusedByClientError(outcome.problem.status)) {
        return outcome;
      }

      sent.forEach((owner, mediaId) => unattached.current.set(mediaId, owner));
      const mediaMissing = outcome.problem.code === MEDIA_NOT_FOUND;
      if (mediaMissing) {
        forget(mediaIds);
      }

      if (gone.current || mediaMissing) {
        sent.forEach((_, mediaId) => {
          discard(mediaId);
        });
      }

      return outcome;
    },
    [discard, forget],
  );

  const publish = useCallback(
    async <T>(stillHere: StillHere, send: SendPost<T>): Promise<Outcome<T> | undefined> => {
      const scope = photoUploads.begin();
      const mediaIds: string[] = [];
      for (const draft of photos) {
        if (!stillHere()) {
          return undefined;
        }

        const outcome = await uploadOne(draft, scope);
        if (!outcome.ok) {
          return failed(outcome.problem);
        }

        mediaIds.push(outcome.value);
      }

      if (!stillHere()) {
        return undefined;
      }

      return carry(scope, mediaIds, send);
    },
    [photoUploads, photos, uploadOne, carry],
  );

  return {
    photos: photos.map((draft) => ({ key: draft.key, uri: draft.photo.uri })),
    canAdd: photos.length < MAX_POST_PHOTOS,
    pick,
    remove,
    publish,
  };
}

function takeUnattached(
  unattached: Map<string, PhotoUploadScope>,
  mediaIds: readonly string[],
): Map<string, PhotoUploadScope> {
  const taken = new Map<string, PhotoUploadScope>();
  mediaIds.forEach((mediaId) => {
    const owner = unattached.get(mediaId);
    if (owner === undefined) {
      return;
    }

    unattached.delete(mediaId);
    taken.set(mediaId, owner);
  });

  return taken;
}

function refusedByClientError(status: number): boolean {
  return status >= 400 && status < 500;
}
