import type { components } from '@libro/contracts';
import type { MessageKey } from '../i18n';
import type { AvatarPreset, Genre } from './profile-types';

type TreeStage = components['schemas']['TreeV1']['stage'];

const GENRE_LABELS: Readonly<Record<Genre, MessageKey>> = {
  fantasy: 'profile.genre.fantasy',
  science_fiction: 'profile.genre.science_fiction',
  crime: 'profile.genre.crime',
  thriller: 'profile.genre.thriller',
  romance: 'profile.genre.romance',
  literary_fiction: 'profile.genre.literary_fiction',
  classics: 'profile.genre.classics',
  historical_fiction: 'profile.genre.historical_fiction',
  horror: 'profile.genre.horror',
  poetry: 'profile.genre.poetry',
  drama: 'profile.genre.drama',
  biography: 'profile.genre.biography',
  history: 'profile.genre.history',
  philosophy: 'profile.genre.philosophy',
  psychology: 'profile.genre.psychology',
  self_help: 'profile.genre.self_help',
  science: 'profile.genre.science',
  travel: 'profile.genre.travel',
  children: 'profile.genre.children',
  young_adult: 'profile.genre.young_adult',
  comics: 'profile.genre.comics',
  non_fiction_other: 'profile.genre.non_fiction_other',
};

const STAGE_LABELS: Readonly<Record<TreeStage, MessageKey>> = {
  seed: 'profile.tree.stage.seed',
  sapling: 'profile.tree.stage.sapling',
  young: 'profile.tree.stage.young',
  mature: 'profile.tree.stage.mature',
};

export const AVATAR_PRESETS: readonly AvatarPreset[] = [
  'avatar_01',
  'avatar_02',
  'avatar_03',
  'avatar_04',
  'avatar_05',
  'avatar_06',
  'avatar_07',
  'avatar_08',
  'avatar_09',
  'avatar_10',
  'avatar_11',
  'avatar_12',
];

export const GENRES = Object.keys(GENRE_LABELS) as Genre[];

export function isGenre(value: string): value is Genre {
  return Object.hasOwn(GENRE_LABELS, value);
}

export function genreLabel(value: string): MessageKey | undefined {
  return isGenre(value) ? GENRE_LABELS[value] : undefined;
}

export function stageLabel(value: string): MessageKey {
  return Object.hasOwn(STAGE_LABELS, value)
    ? STAGE_LABELS[value as TreeStage]
    : 'profile.tree.stage.unknown';
}

export function presetIndexOf(value: string | null): number | undefined {
  if (value === null) {
    return undefined;
  }

  const index = AVATAR_PRESETS.indexOf(value as AvatarPreset);

  return index === -1 ? undefined : index;
}
