import { z } from 'zod';
import {
  mediaVariantsSchema,
  toMediaVariantsResponse,
  urlsExpireAtSchema,
} from '../../media/index.js';
import { AVATAR_PRESETS } from '../domain/avatar-presets.js';
import { FOLLOW_LISTS_VISIBILITIES } from '../domain/follow-lists-visibility.js';
import { GENRES } from '../domain/genres.js';
import type { Avatar, Profile, ProfileSummary } from '../domain/profile.js';
import type { Page } from '../domain/profile-page.js';

const avatarSchema = z
  .object({
    variants: mediaVariantsSchema,
    urlsExpireAt: urlsExpireAtSchema('profile'),
  })
  .meta({ id: 'ProfileAvatar' });

const profileIdentity = {
  userId: z.uuid(),
  handle: z.string().meta({ example: 'jana.novakova' }),
  displayName: z.string().nullable(),
};

export const avatarPresetSchema = z.enum(AVATAR_PRESETS).nullable().meta({
  description:
    'Key of the preset avatar the app ships (GET /v1/profiles/avatar-presets), or null; a profile has a preset or a photo avatar, never both',
});

const officialSchema = z
  .boolean()
  .meta({ description: 'Whether this is an official Libro account (the app shows a badge)' });

const followedByMeSchema = z
  .boolean()
  .meta({ description: 'Whether the signed-in user follows this profile' });

const blockedByMeSchema = z.boolean().meta({
  description: 'Whether the signed-in user blocks this profile (false on the own profile)',
});

export const profileSummarySchema = z
  .object({
    ...profileIdentity,
    avatar: avatarSchema.nullable(),
    avatarPreset: avatarPresetSchema,
    official: officialSchema,
    followedByMe: followedByMeSchema,
  })
  .meta({ id: 'ProfileSummary' });

export const profileSchema = z
  .object({
    ...profileIdentity,
    bio: z.string().nullable(),
    favouriteQuote: z.string().nullable(),
    favouriteCafe: z.string().nullable(),
    favouriteGenres: z.array(z.enum(GENRES)),
    topBooks: z
      .array(
        z.object({
          id: z.uuid(),
          title: z.string(),
          authors: z.array(z.object({ id: z.uuid(), name: z.string() })),
        }),
      )
      .meta({ description: 'At most 3 books, best first' }),
    avatar: avatarSchema.nullable(),
    avatarPreset: avatarPresetSchema,
    official: officialSchema,
    followerCount: z.int(),
    followingCount: z.int(),
    followedByMe: followedByMeSchema,
    blockedByMe: blockedByMeSchema,
  })
  .meta({ id: 'Profile' });

export const ownProfileSchema = profileSchema
  .extend({
    followListsVisibility: z.enum(FOLLOW_LISTS_VISIBILITIES).meta({
      description: 'Who sees your followers and following lists: everyone, or nobody but you',
    }),
  })
  .meta({ id: 'OwnProfile' });

export const profileSummaryPageSchema = z
  .object({
    items: z.array(profileSummarySchema),
    nextOffset: z
      .int()
      .nullable()
      .meta({ description: 'Offset of the next page, null on the last' }),
  })
  .meta({ id: 'ProfileSummaryPage' });

export const genresSchema = z
  .object({
    genres: z.array(z.enum(GENRES)).meta({
      description: 'Stable genre keys for favouriteGenres; the app translates them',
    }),
  })
  .meta({ id: 'ProfileGenres' });

export const avatarPresetsSchema = z
  .object({
    presets: z.array(z.enum(AVATAR_PRESETS)).meta({
      description:
        'Stable preset avatar keys for avatarPreset, in display order; the app ships the images',
    }),
  })
  .meta({ id: 'ProfileAvatarPresets' });

export type ProfileResponse = z.infer<typeof profileSchema>;

export type OwnProfileResponse = z.infer<typeof ownProfileSchema>;

export type ProfileSummaryResponse = z.infer<typeof profileSummarySchema>;

export type ProfileSummaryPageResponse = z.infer<typeof profileSummaryPageSchema>;

export type GenresResponse = z.infer<typeof genresSchema>;

export type AvatarPresetsResponse = z.infer<typeof avatarPresetsSchema>;

type AvatarResponse = z.infer<typeof avatarSchema>;

export function toProfileSummaryResponse({
  userId,
  handle,
  displayName,
  avatar,
  avatarPreset,
  official,
  followedByMe,
}: ProfileSummary): ProfileSummaryResponse {
  return {
    userId,
    handle,
    displayName,
    avatar: toAvatarResponse(avatar),
    avatarPreset,
    official,
    followedByMe,
  };
}

export function toProfileResponse(profile: Profile): ProfileResponse {
  return {
    userId: profile.userId,
    handle: profile.handle,
    displayName: profile.displayName,
    bio: profile.bio,
    favouriteQuote: profile.favouriteQuote,
    favouriteCafe: profile.favouriteCafe,
    favouriteGenres: [...profile.favouriteGenres],
    topBooks: profile.topBooks.map(({ id, title, authors }) => ({
      id,
      title,
      authors: authors.map((author) => ({ id: author.id, name: author.name })),
    })),
    avatar: toAvatarResponse(profile.avatar),
    avatarPreset: profile.avatarPreset,
    official: profile.official,
    followerCount: profile.followerCount,
    followingCount: profile.followingCount,
    followedByMe: profile.followedByMe,
    blockedByMe: profile.blockedByMe,
  };
}

export function toOwnProfileResponse(profile: Profile): OwnProfileResponse {
  return {
    ...toProfileResponse(profile),
    followListsVisibility: profile.followListsVisibility,
  };
}

export function toProfileSummaryPageResponse({
  items,
  nextOffset,
}: Page<ProfileSummary>): ProfileSummaryPageResponse {
  return { items: items.map(toProfileSummaryResponse), nextOffset };
}

function toAvatarResponse(avatar: Avatar | null): AvatarResponse | null {
  if (!avatar) {
    return null;
  }

  const { variants, urlsExpireAt } = avatar;

  return { variants: toMediaVariantsResponse(variants), urlsExpireAt: urlsExpireAt.toISOString() };
}
