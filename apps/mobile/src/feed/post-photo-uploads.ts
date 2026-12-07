import { SESSION_CHANGED } from '../api';
import { clientProblem, failed, type Outcome } from '../auth/outcome';
import type { SessionGenerations } from '../auth/session-ports';
import type { MediaUploads, UploadedMedia } from '../media/media-uploads';
import type { PickedPhoto } from '../media/photo-picker';

export type PostPhotoSessions = Pick<SessionGenerations, 'currentGeneration' | 'isCurrent'>;

export interface PhotoUploadScope {
  isCurrent(): boolean;
  upload(photo: PickedPhoto): Promise<Outcome<UploadedMedia>>;
  discard(mediaId: string): void;
}

export interface PostPhotoUploads {
  begin(): PhotoUploadScope;
}

export class SessionScopedPostPhotoUploads implements PostPhotoUploads {
  private readonly uploads: MediaUploads;
  private readonly sessions: PostPhotoSessions;

  constructor(uploads: MediaUploads, sessions: PostPhotoSessions) {
    this.uploads = uploads;
    this.sessions = sessions;
  }

  begin(): PhotoUploadScope {
    return new GenerationUploadScope(this.uploads, this.sessions);
  }
}

class GenerationUploadScope implements PhotoUploadScope {
  private readonly uploads: MediaUploads;
  private readonly sessions: PostPhotoSessions;
  private readonly generation: number;

  constructor(uploads: MediaUploads, sessions: PostPhotoSessions) {
    this.uploads = uploads;
    this.sessions = sessions;
    this.generation = sessions.currentGeneration();
  }

  isCurrent(): boolean {
    return this.sessions.isCurrent(this.generation);
  }

  async upload(photo: PickedPhoto): Promise<Outcome<UploadedMedia>> {
    if (!this.isCurrent()) {
      return failed(clientProblem(SESSION_CHANGED));
    }

    const outcome = await this.uploads.upload(photo);
    if (!this.isCurrent()) {
      return failed(clientProblem(SESSION_CHANGED));
    }

    return outcome;
  }

  discard(mediaId: string): void {
    if (!this.isCurrent()) {
      return;
    }

    void this.uploads.discard(mediaId);
  }
}
