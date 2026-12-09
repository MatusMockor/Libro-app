import { NETWORK_UNAVAILABLE, SESSION_CHANGED, type ApiProblem } from '../api';
import { ObservableValue, type Unsubscribe } from '../auth/observable-value';
import { clientProblem, failed, succeeded, type Outcome } from '../auth/outcome';
import { SerialQueue } from '../auth/serial-queue';
import type { SessionGenerations } from '../auth/session-ports';
import type { MediaUploads } from '../media/media-uploads';
import {
  PHOTO_PICKER_FAILED,
  PHOTO_UNREADABLE,
  type PhotoPickOptions,
  type PhotoPicker,
} from '../media/photo-picker';
import type { AvatarChanges, Profiles } from './profile-services';
import type { AvatarPreset, OwnProfile, ProfileChanges } from './profile-types';

export type AvatarSessions = Pick<SessionGenerations, 'currentGeneration' | 'isCurrent'>;

export interface AvatarServices {
  readonly profiles: Pick<Profiles, 'update'>;
  readonly uploads: MediaUploads;
}

export type AvatarServicesOf = (generation: number) => AvatarServices;

export const AVATAR_PHOTO: PhotoPickOptions = { squareCrop: true, reencodeAsJpeg: true };

const TOO_MANY_REQUESTS = 429;
const SERVER_ERROR = 500;

interface UploadedPhoto {
  readonly generation: number;
  readonly mediaId: string;
}

interface KeptPhoto extends UploadedPhoto {
  readonly operation: number;
}

interface GenerationScope {
  readonly generation: number;
  readonly queue: SerialQueue;
  readonly services: AvatarServices;
}

export class HttpAvatarChanges implements AvatarChanges {
  private readonly picker: PhotoPicker;
  private readonly sessions: AvatarSessions;
  private readonly servicesOf: AvatarServicesOf;
  private unapplied: KeptPhoto | undefined = undefined;
  private readonly retryAvailable = new ObservableValue(false);
  private latestOperation = 0;
  private scope: GenerationScope | undefined = undefined;

  constructor(picker: PhotoPicker, sessions: AvatarSessions, servicesOf: AvatarServicesOf) {
    this.picker = picker;
    this.sessions = sessions;
    this.servicesOf = servicesOf;
  }

  async choosePhoto(): Promise<Outcome<OwnProfile | undefined>> {
    const operation = this.begin();
    const generation = this.sessions.currentGeneration();
    const scope = this.scopeOf(generation);
    const pick = await this.picker.pick(AVATAR_PHOTO);
    if (pick.kind === 'failed') {
      return failed(clientProblem(PHOTO_PICKER_FAILED));
    }

    if (pick.kind === 'unreadable') {
      return failed(clientProblem(PHOTO_UNREADABLE));
    }

    if (pick.kind === 'cancelled') {
      return succeeded(undefined);
    }

    if (!this.sessions.isCurrent(generation)) {
      return failed(clientProblem(SESSION_CHANGED));
    }

    const media = await scope.services.uploads.upload(pick.photo);
    if (!media.ok) {
      return media;
    }

    return this.apply({ generation, mediaId: media.value.id }, operation);
  }

  hasUnappliedPhoto(): boolean {
    return this.unapplied !== undefined && this.sessions.isCurrent(this.unapplied.generation);
  }

  onUnappliedPhotoChange(listener: () => void): Unsubscribe {
    return this.retryAvailable.subscribe(listener);
  }

  async retryPhoto(): Promise<Outcome<OwnProfile | undefined>> {
    const photo = this.unapplied;
    if (photo === undefined || !this.sessions.isCurrent(photo.generation)) {
      this.keep(undefined);

      return succeeded(undefined);
    }

    return this.apply(photo, this.begin());
  }

  choosePreset(preset: AvatarPreset): Promise<Outcome<OwnProfile>> {
    return this.replacePhoto({ avatarPreset: preset });
  }

  remove(): Promise<Outcome<OwnProfile>> {
    return this.replacePhoto({ avatarMediaId: null, avatarPreset: null });
  }

  private begin(): number {
    this.latestOperation += 1;

    return this.latestOperation;
  }

  private async apply(
    photo: UploadedPhoto,
    operation: number,
  ): Promise<Outcome<OwnProfile | undefined>> {
    if (!this.sessions.isCurrent(photo.generation)) {
      return failed(clientProblem(SESSION_CHANGED));
    }

    const scope = this.scopeOf(photo.generation);

    return scope.queue.run(async () => {
      if (!this.sessions.isCurrent(photo.generation)) {
        return failed(clientProblem(SESSION_CHANGED));
      }

      if (operation !== this.latestOperation) {
        return succeeded(undefined);
      }

      this.keep(undefined);
      const outcome = await scope.services.profiles.update({ avatarMediaId: photo.mediaId });
      if (!this.sessions.isCurrent(photo.generation)) {
        return outcome;
      }

      const retryable =
        !outcome.ok && isPassing(outcome.problem) && operation === this.latestOperation;
      this.keep(retryable ? { ...photo, operation } : undefined);

      return outcome;
    });
  }

  private async replacePhoto(change: ProfileChanges): Promise<Outcome<OwnProfile>> {
    const operation = this.begin();
    const { queue, services } = this.scopeOf(this.sessions.currentGeneration());
    const outcome = await queue.run(() => services.profiles.update(change));
    if (outcome.ok && this.unapplied !== undefined && this.unapplied.operation < operation) {
      this.keep(undefined);
    }

    return outcome;
  }

  private scopeOf(generation: number): GenerationScope {
    if (this.scope?.generation !== generation) {
      this.scope = { generation, queue: new SerialQueue(), services: this.servicesOf(generation) };
    }

    return this.scope;
  }

  private keep(photo: KeptPhoto | undefined): void {
    this.unapplied = photo;
    this.retryAvailable.set(photo !== undefined);
  }
}

function isPassing(problem: ApiProblem): boolean {
  return (
    problem.code === NETWORK_UNAVAILABLE ||
    problem.status === TOO_MANY_REQUESTS ||
    problem.status >= SERVER_ERROR
  );
}
