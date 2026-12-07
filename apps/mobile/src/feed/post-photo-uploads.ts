import { SESSION_CHANGED, type ApiClient, type SessionBoundClients } from '../api';
import { clientProblem, failed, type Outcome } from '../auth/outcome';
import type { SessionGenerations } from '../auth/session-ports';
import type { MediaUploads, UploadedMedia } from '../media/media-uploads';
import type { PickedPhoto } from '../media/photo-picker';
import type { Post } from './activity-feed';
import type { NewPost, Posts } from './posts';

export type PostPhotoSessions = Pick<SessionGenerations, 'currentGeneration' | 'isCurrent'>;

export type PostCreation = Pick<Posts, 'create'>;

export interface ScopedPostServices {
  readonly uploads: MediaUploads;
  readonly posts: PostCreation;
}

export type ScopedPostServicesFactory = (api: ApiClient) => ScopedPostServices;

export interface PhotoUploadScope {
  isCurrent(): boolean;
  upload(photo: PickedPhoto): Promise<Outcome<UploadedMedia>>;
  createPost(post: NewPost): Promise<Outcome<Post>>;
  discard(mediaId: string): void;
}

export interface PostPhotoUploads {
  begin(): PhotoUploadScope;
}

export class SessionScopedPostPhotoUploads implements PostPhotoUploads {
  private readonly clients: SessionBoundClients;
  private readonly sessions: PostPhotoSessions;
  private readonly servicesOf: ScopedPostServicesFactory;

  constructor(
    clients: SessionBoundClients,
    sessions: PostPhotoSessions,
    servicesOf: ScopedPostServicesFactory,
  ) {
    this.clients = clients;
    this.sessions = sessions;
    this.servicesOf = servicesOf;
  }

  begin(): PhotoUploadScope {
    const generation = this.sessions.currentGeneration();

    return new GenerationUploadScope(
      this.sessions,
      generation,
      this.servicesOf(this.clients.boundTo(generation)),
    );
  }
}

class GenerationUploadScope implements PhotoUploadScope {
  private readonly sessions: PostPhotoSessions;
  private readonly generation: number;
  private readonly services: ScopedPostServices;

  constructor(sessions: PostPhotoSessions, generation: number, services: ScopedPostServices) {
    this.sessions = sessions;
    this.generation = generation;
    this.services = services;
  }

  isCurrent(): boolean {
    return this.sessions.isCurrent(this.generation);
  }

  async upload(photo: PickedPhoto): Promise<Outcome<UploadedMedia>> {
    if (!this.isCurrent()) {
      return sessionChanged();
    }

    const outcome = await this.services.uploads.upload(photo);
    if (!this.isCurrent()) {
      return sessionChanged();
    }

    return outcome;
  }

  createPost(post: NewPost): Promise<Outcome<Post>> {
    if (!this.isCurrent()) {
      return Promise.resolve(sessionChanged());
    }

    return this.services.posts.create(post);
  }

  discard(mediaId: string): void {
    if (!this.isCurrent()) {
      return;
    }

    void this.services.uploads.discard(mediaId);
  }
}

function sessionChanged<T>(): Outcome<T> {
  return failed(clientProblem(SESSION_CHANGED));
}
