import type { ApiProblem } from '../api';
import type { MessageKey } from '../i18n';
import { isGenre } from './labels';
import {
  BIO_MAX_LENGTH,
  CAFE_MAX_LENGTH,
  DISPLAY_NAME_MAX_LENGTH,
  exceeds,
  handleProblem,
  normaliseHandle,
  normaliseText,
  QUOTE_MAX_LENGTH,
} from './profile-rules';
import type { Genre, OwnProfile, ProfileChanges, TopBook } from './profile-types';

export interface ProfileForm {
  readonly handle: string;
  readonly displayName: string;
  readonly bio: string;
  readonly favouriteQuote: string;
  readonly favouriteCafe: string;
  readonly favouriteGenres: readonly Genre[];
  readonly topBooks: readonly TopBook[];
}

export type ProfileTextField =
  'handle' | 'displayName' | 'bio' | 'favouriteQuote' | 'favouriteCafe';

export type ProfileFieldErrors = Readonly<Partial<Record<ProfileTextField, MessageKey>>>;

type OptionalTextField = Exclude<ProfileTextField, 'handle'>;

const TEXT_LIMITS: Readonly<Record<OptionalTextField, readonly [number, MessageKey]>> = {
  displayName: [DISPLAY_NAME_MAX_LENGTH, 'profile.edit.displayNameTooLong'],
  bio: [BIO_MAX_LENGTH, 'profile.edit.textTooLong'],
  favouriteQuote: [QUOTE_MAX_LENGTH, 'profile.edit.textTooLong'],
  favouriteCafe: [CAFE_MAX_LENGTH, 'profile.edit.cafeTooLong'],
};

const OPTIONAL_TEXT_FIELDS = Object.keys(TEXT_LIMITS) as OptionalTextField[];

export function formOf(profile: OwnProfile): ProfileForm {
  return {
    handle: profile.handle,
    displayName: profile.displayName ?? '',
    bio: profile.bio ?? '',
    favouriteQuote: profile.favouriteQuote ?? '',
    favouriteCafe: profile.favouriteCafe ?? '',
    favouriteGenres: profile.favouriteGenres.filter(isGenre),
    topBooks: profile.topBooks,
  };
}

export function validate(form: ProfileForm): ProfileFieldErrors {
  const handle = handleProblem(form.handle);
  const errors = OPTIONAL_TEXT_FIELDS.flatMap(
    (field): (readonly [ProfileTextField, MessageKey])[] => {
      const [limit, message] = TEXT_LIMITS[field];

      return exceeds(form[field], limit) ? [[field, message]] : [];
    },
  );
  if (handle !== undefined) {
    errors.unshift(['handle', handle]);
  }

  return Object.fromEntries(errors);
}

export function changesOf(form: ProfileForm, profile: OwnProfile): ProfileChanges {
  const handle = normaliseHandle(form.handle);
  const texts = OPTIONAL_TEXT_FIELDS.flatMap((field) => {
    const value = optionalText(form[field]);

    return value === profile[field] ? [] : [[field, value] as const];
  });
  const genres = [...form.favouriteGenres];
  const topBookIds = form.topBooks.map((book) => book.id);

  return {
    ...(handle === profile.handle ? {} : { handle }),
    ...Object.fromEntries(texts),
    ...(sameList(genres, profile.favouriteGenres.filter(isGenre))
      ? {}
      : { favouriteGenres: genres }),
    ...(sameList(
      topBookIds,
      profile.topBooks.map((book) => book.id),
    )
      ? {}
      : { topBookIds }),
  };
}

export function fieldErrorsOf(problem: ApiProblem): ProfileFieldErrors {
  if (problem.code === 'handle_taken') {
    return { handle: 'profile.errors.handleTaken' };
  }

  if (problem.code !== 'validation_failed') {
    return {};
  }

  return Object.fromEntries(
    problem.errors.flatMap((error): (readonly [ProfileTextField, MessageKey])[] => {
      if (error.path === 'handle') {
        return [['handle', 'profile.edit.handleInvalid']];
      }

      if (isOptionalTextField(error.path)) {
        return [[error.path, TEXT_LIMITS[error.path][1]]];
      }

      return [];
    }),
  );
}

export function hasErrors(errors: ProfileFieldErrors): boolean {
  return Object.keys(errors).length > 0;
}

function isOptionalTextField(path: string): path is OptionalTextField {
  return Object.hasOwn(TEXT_LIMITS, path);
}

function optionalText(value: string): string | null {
  const normalised = normaliseText(value);

  return normalised === '' ? null : normalised;
}

function sameList(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}
