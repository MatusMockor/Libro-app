import type { DataSource } from 'typeorm';
import { describe, expect } from 'vitest';
import type { ProblemDetails } from '../../../src/http/problem-details/problem-details.schema.js';
import type { PostResponse } from '../../../src/modules/feed/http/post.response.js';
import type {
  AvatarPresetsResponse,
  OwnProfileResponse,
  ProfileResponse,
  ProfileSummaryPageResponse,
} from '../../../src/modules/profiles/http/profile.response.js';
import {
  PROFILES_ROUTE,
  profileRoute,
  test,
  uploadPhoto,
  type Member,
} from './profiles.fixture.js';

const AVATAR_PRESETS_ROUTE = `${PROFILES_ROUTE}/avatar-presets`;

interface StoredAvatarRow {
  readonly avatarPreset: string | null;
  readonly avatarMediaId: string | null;
}

async function storedAvatar(dataSource: DataSource, userId: string): Promise<StoredAvatarRow> {
  const [row] = await dataSource.query<StoredAvatarRow[]>(
    `SELECT avatar_preset AS "avatarPreset", avatar_media_id AS "avatarMediaId"
     FROM profiles.profiles
     WHERE user_id = $1`,
    [userId],
  );
  expect(row).toBeDefined();

  return row as StoredAvatarRow;
}

async function updatedProfile(member: Member, body: object): Promise<OwnProfileResponse> {
  const response = await member.updateProfile(body);
  expect(response.status).toBe(200);

  return response.body as OwnProfileResponse;
}

describe('GET /v1/profiles/avatar-presets', () => {
  test('answers the preset keys in display order', async ({ member }) => {
    const response = await member.get(AVATAR_PRESETS_ROUTE);

    expect(response.status).toBe(200);
    expect(response.body as AvatarPresetsResponse).toStrictEqual({
      presets: [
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
      ],
    });
  });

  test('answers 401 authentication_required without an access token', async ({ http }) => {
    const response = await http.get(AVATAR_PRESETS_ROUTE);

    expect(response.status).toBe(401);
    expect((response.body as ProblemDetails).code).toBe('authentication_required');
  });
});

describe('avatar preset', () => {
  test('has no preset by default', async ({ member }) => {
    expect((await member.profile()).avatarPreset).toBeNull();
  });

  test('sets a preset avatar', async ({ member, dataSource }) => {
    const profile = await updatedProfile(member, { avatarPreset: 'avatar_03' });

    expect(profile).toMatchObject({ avatarPreset: 'avatar_03', avatar: null });
    expect(await member.profile()).toStrictEqual(profile);
    expect(await storedAvatar(dataSource, member.id)).toStrictEqual({
      avatarPreset: 'avatar_03',
      avatarMediaId: null,
    });
  });

  test('a photo replaces the preset and a preset replaces the photo', async ({
    http,
    member,
    dataSource,
  }) => {
    const photo = await uploadPhoto(http, member);
    await updatedProfile(member, { avatarPreset: 'avatar_05' });

    const withPhoto = await updatedProfile(member, { avatarMediaId: photo.id });
    const photoRow = await storedAvatar(dataSource, member.id);
    const withPreset = await updatedProfile(member, { avatarPreset: 'avatar_07' });
    const presetRow = await storedAvatar(dataSource, member.id);

    expect(withPhoto.avatarPreset).toBeNull();
    expect(withPhoto.avatar).not.toBeNull();
    expect(photoRow).toStrictEqual({ avatarPreset: null, avatarMediaId: photo.id });
    expect(withPreset).toMatchObject({ avatarPreset: 'avatar_07', avatar: null });
    expect(presetRow).toStrictEqual({ avatarPreset: 'avatar_07', avatarMediaId: null });
  });

  test('removes the preset with null', async ({ newMember }) => {
    const member = await newMember({ avatarPreset: 'avatar_02' });

    const profile = await updatedProfile(member, { avatarPreset: null });

    expect(profile.avatarPreset).toBeNull();
    expect((await member.profile()).avatarPreset).toBeNull();
  });

  test('keeps the photo avatar when only the preset is cleared', async ({
    http,
    member,
    dataSource,
  }) => {
    const photo = await uploadPhoto(http, member);
    await updatedProfile(member, { avatarMediaId: photo.id });

    const profile = await updatedProfile(member, { avatarPreset: null });

    expect(profile.avatar).not.toBeNull();
    expect(await storedAvatar(dataSource, member.id)).toStrictEqual({
      avatarPreset: null,
      avatarMediaId: photo.id,
    });
  });

  test('keeps the preset when other fields change', async ({ newMember }) => {
    const member = await newMember({ avatarPreset: 'avatar_04' });

    const profile = await updatedProfile(member, { displayName: 'Jana' });

    expect(profile).toMatchObject({ displayName: 'Jana', avatarPreset: 'avatar_04' });
  });

  test('rejects a preset and a photo in one body with 400 validation_failed', async ({
    http,
    member,
  }) => {
    const photo = await uploadPhoto(http, member);
    const before = await member.profile();

    const response = await member.updateProfile({
      avatarPreset: 'avatar_01',
      avatarMediaId: photo.id,
    });
    const problem = response.body as ProblemDetails;

    expect(response.status).toBe(400);
    expect(problem.code).toBe('validation_failed');
    expect(problem.errors).toEqual([
      expect.objectContaining({ path: 'avatarPreset', code: 'custom' }),
    ]);
    expect(await member.profile()).toStrictEqual(before);
  });

  test.for([
    { input: 'avatar_13', code: 'invalid_value' },
    { input: 'AVATAR_01', code: 'invalid_value' },
    { input: '', code: 'invalid_value' },
    { input: 1, code: 'invalid_value' },
  ])('rejects $input with 400 validation_failed', async ({ input, code }, { member }) => {
    const before = await member.profile();

    const response = await member.updateProfile({ avatarPreset: input });
    const problem = response.body as ProblemDetails;

    expect(response.status).toBe(400);
    expect(problem.code).toBe('validation_failed');
    expect(problem.errors).toEqual([expect.objectContaining({ path: 'avatarPreset', code })]);
    expect(await member.profile()).toStrictEqual(before);
  });

  test('shows the preset to other users in the profile and in summaries', async ({
    http,
    newMember,
  }) => {
    const jana = await newMember({ handle: 'jana.reads' });
    await updatedProfile(jana, { avatarPreset: 'avatar_09' });
    const other = await newMember();
    const published = await http
      .post('/v1/posts')
      .set('Authorization', jana.authorization)
      .send({ text: 'Ahoj' });
    expect(published.status).toBe(201);

    const profile = await other.get(profileRoute(jana.id));
    const found = await other.get(`${PROFILES_ROUTE}?q=jana`);
    const post = await other.get(`/v1/posts/${(published.body as PostResponse).id}`);

    expect((profile.body as ProfileResponse).avatarPreset).toBe('avatar_09');
    expect((found.body as ProfileSummaryPageResponse).items).toEqual([
      expect.objectContaining({ userId: jana.id, avatar: null, avatarPreset: 'avatar_09' }),
    ]);
    expect((post.body as PostResponse).author).toMatchObject({
      userId: jana.id,
      avatarPreset: 'avatar_09',
    });
  });

  test('answers no preset for a stored key that is no longer in the list', async ({
    newMember,
  }) => {
    const jana = await newMember({ handle: 'jana.reads', avatarPreset: 'avatar_retired' });
    const other = await newMember();

    const profile = await other.get(profileRoute(jana.id));
    const found = await other.get(`${PROFILES_ROUTE}?q=jana`);

    expect((profile.body as ProfileResponse).avatarPreset).toBeNull();
    expect((found.body as ProfileSummaryPageResponse).items).toEqual([
      expect.objectContaining({ userId: jana.id, avatarPreset: null }),
    ]);
    expect((await jana.profile()).avatarPreset).toBeNull();
  });
});
