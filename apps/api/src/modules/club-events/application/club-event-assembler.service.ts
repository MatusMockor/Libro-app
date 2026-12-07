import { Inject, Injectable } from '@nestjs/common';
import { BOOK_CATALOGUE, type BookCatalogue, type WorkSummary } from '../../books/index.js';
import {
  MEDIA_LIBRARY,
  toMediaPhoto,
  type MediaLibrary,
  type MediaPhoto,
  type MediaWithUrls,
} from '../../media/index.js';
import {
  BLOCK_LIST,
  MAX_PROFILE_SUMMARIES_PER_CALL,
  PROFILE_DIRECTORY,
  SOCIAL_GRAPH,
  type BlockList,
  type ProfileDirectory,
  type ProfileSummary,
  type SocialGraph,
} from '../../profiles/index.js';
import { idChunks } from '../../../shared/id-batch.js';
import type { AttendeePreview } from '../domain/attendee.js';
import {
  ATTENDEES_PREVIEW_SIZE,
  type ClubEvent,
  type StoredClubEvent,
} from '../domain/club-event.js';
import { ATTENDANCE_REPOSITORY, type AttendanceRepository } from './attendance-repository.js';

interface ClubEventReferences {
  readonly previews: ReadonlyMap<string, readonly string[]>;
  readonly profiles: ReadonlyMap<string, ProfileSummary>;
  readonly works: ReadonlyMap<string, WorkSummary>;
  readonly photos: ReadonlyMap<string, MediaWithUrls>;
}

@Injectable()
export class ClubEventAssemblerService {
  constructor(
    @Inject(ATTENDANCE_REPOSITORY) private readonly attendances: AttendanceRepository,
    @Inject(SOCIAL_GRAPH) private readonly graph: SocialGraph,
    @Inject(BLOCK_LIST) private readonly blocks: BlockList,
    @Inject(PROFILE_DIRECTORY) private readonly profiles: ProfileDirectory,
    @Inject(BOOK_CATALOGUE) private readonly books: BookCatalogue,
    @Inject(MEDIA_LIBRARY) private readonly media: MediaLibrary,
  ) {}

  async event(viewerId: string, stored: StoredClubEvent): Promise<ClubEvent> {
    return assemble(stored, await this.referencesOf(viewerId, [stored]));
  }

  async events(viewerId: string, stored: readonly StoredClubEvent[]): Promise<ClubEvent[]> {
    if (stored.length === 0) {
      return [];
    }

    const references = await this.referencesOf(viewerId, stored);

    return stored.map((event) => assemble(event, references));
  }

  private async referencesOf(
    viewerId: string,
    stored: readonly StoredClubEvent[],
  ): Promise<ClubEventReferences> {
    const previews = await this.previewsOf(viewerId, stored);
    const [profiles, works, photos] = await Promise.all([
      this.summariesOf(
        viewerId,
        previews.map(({ userId }) => userId),
      ),
      this.books.findWorkSummaries(presentIds(stored.map(({ workId }) => workId))),
      this.media.findMany(presentIds(stored.map(({ photoMediaId }) => photoMediaId))),
    ]);

    return { previews: groupedByEvent(previews), profiles, works, photos };
  }

  private async previewsOf(
    viewerId: string,
    stored: readonly StoredClubEvent[],
  ): Promise<AttendeePreview[]> {
    const [followeeIds, hiddenUserIds] = await Promise.all([
      this.graph.followeeIdsOf(viewerId),
      this.blocks.blockedEitherWay(viewerId),
    ]);

    return this.attendances.previews({
      eventIds: stored.map(({ id }) => id),
      followeeIds,
      hiddenUserIds,
      size: ATTENDEES_PREVIEW_SIZE,
    });
  }

  private async summariesOf(
    viewerId: string,
    userIds: readonly string[],
  ): Promise<ReadonlyMap<string, ProfileSummary>> {
    const found = await Promise.all(
      idChunks(userIds, MAX_PROFILE_SUMMARIES_PER_CALL).map((chunk) =>
        this.profiles.findSummaries(viewerId, chunk),
      ),
    );

    return new Map(found.flatMap((summaries) => [...summaries]));
  }
}

function presentIds(ids: readonly (string | null)[]): string[] {
  return ids.filter((id): id is string => id !== null);
}

function groupedByEvent(
  previews: readonly AttendeePreview[],
): ReadonlyMap<string, readonly string[]> {
  const grouped = new Map<string, string[]>();
  for (const { eventId, userId } of previews) {
    grouped.set(eventId, [...(grouped.get(eventId) ?? []), userId]);
  }

  return grouped;
}

function assemble(
  { workId, photoMediaId, ...stored }: StoredClubEvent,
  { previews, profiles, works, photos }: ClubEventReferences,
): ClubEvent {
  return {
    ...stored,
    book: workId === null ? null : (works.get(workId) ?? null),
    photo: photoOf(photoMediaId, photos),
    attendeesPreview: (previews.get(stored.id) ?? [])
      .map((userId) => profiles.get(userId))
      .filter((summary): summary is ProfileSummary => summary !== undefined),
  };
}

function photoOf(
  mediaId: string | null,
  photos: ReadonlyMap<string, MediaWithUrls>,
): MediaPhoto | null {
  const media = mediaId === null ? undefined : photos.get(mediaId);

  return media ? toMediaPhoto(media) : null;
}
