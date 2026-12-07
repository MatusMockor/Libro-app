import { NETWORK_UNAVAILABLE, SESSION_CHANGED, type ApiProblem } from '../api';
import { clientProblem, failed, succeeded, type Outcome } from '../auth/outcome';
import type { SessionGenerations } from '../auth/session-ports';
import type { MediaUploads } from '../media/media-uploads';
import { PHOTO_PICKER_FAILED, PHOTO_UNREADABLE, type PhotoPicker } from '../media/photo-picker';
import type { AvatarChanges, Profiles } from './profile-services';
import type { AvatarPreset, OwnProfile } from './profile-types';

export type AvatarSessions = Pick<SessionGenerations, 'currentGeneration' | 'isCurrent'>;

const TOO_MANY_REQUESTS = 429;
const SERVER_ERROR = 500;

interface UploadedPhoto {
  readonly generation: number;
  readonly mediaId: string;
}

interface KeptPhoto extends UploadedPhoto {
  readonly operation: number;
}

export class HttpAvatarChanges implements AvatarChanges {
  private readonly profiles: Profiles;
  private readonly picker: PhotoPicker;
  private readonly uploads: MediaUploads;
  private readonly sessions: AvatarSessions;
  private unapplied: KeptPhoto | undefined = undefined;
  private latestOperation = 0;

  constructor(
    profiles: Profiles,
    picker: PhotoPicker,
    uploads: MediaUploads,
    sessions: AvatarSessions,
  ) {
    this.profiles = profiles;
    this.picker = picker;
    this.uploads = uploads;
    this.sessions = sessions;
  }

  async choosePhoto(): Promise<Outcome<OwnProfile | undefined>> {
    const operation = this.begin();
    const generation = this.sessions.currentGeneration();
    const pick = await this.picker.pick();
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

    const media = await this.uploads.upload(pick.photo);
    if (!media.ok) {
      return media;
    }

    return this.apply({ generation, mediaId: media.value.id }, operation);
  }

  hasUnappliedPhoto(): boolean {
    return this.unapplied !== undefined && this.sessions.isCurrent(this.unapplied.generation);
  }

  async retryPhoto(): Promise<Outcome<OwnProfile | undefined>> {
    const photo = this.unapplied;
    if (photo === undefined || !this.sessions.isCurrent(photo.generation)) {
      this.unapplied = undefined;

      return succeeded(undefined);
    }

    return this.apply(photo, this.begin());
  }

  choosePreset(preset: AvatarPreset): Promise<Outcome<OwnProfile>> {
    return this.replacePhoto(() => this.profiles.update({ avatarPreset: preset }));
  }

  remove(): Promise<Outcome<OwnProfile>> {
    return this.replacePhoto(() =>
      this.profiles.update({ avatarMediaId: null, avatarPreset: null }),
    );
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

    if (operation !== this.latestOperation) {
      return succeeded(undefined);
    }

    const kept = { generation: photo.generation, mediaId: photo.mediaId, operation };
    this.unapplied = kept;
    const outcome = await this.profiles.update({ avatarMediaId: photo.mediaId });
    if (this.unapplied !== kept) {
      return outcome;
    }

    if (outcome.ok || !isPassing(outcome.problem) || operation !== this.latestOperation) {
      this.unapplied = undefined;
    }

    return outcome;
  }

  private async replacePhoto(
    change: () => Promise<Outcome<OwnProfile>>,
  ): Promise<Outcome<OwnProfile>> {
    const operation = this.begin();
    const outcome = await change();
    if (outcome.ok && this.unapplied !== undefined && this.unapplied.operation < operation) {
      this.unapplied = undefined;
    }

    return outcome;
  }
}

function isPassing(problem: ApiProblem): boolean {
  return (
    problem.code === NETWORK_UNAVAILABLE ||
    problem.status === TOO_MANY_REQUESTS ||
    problem.status >= SERVER_ERROR
  );
}
