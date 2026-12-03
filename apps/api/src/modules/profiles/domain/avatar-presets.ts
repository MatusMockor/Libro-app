export const AVATAR_PRESETS = [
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
] as const;

export type AvatarPreset = (typeof AVATAR_PRESETS)[number];

const KNOWN_AVATAR_PRESETS: ReadonlySet<string> = new Set(AVATAR_PRESETS);

function isAvatarPreset(value: string): value is AvatarPreset {
  return KNOWN_AVATAR_PRESETS.has(value);
}

export function knownAvatarPreset(value: string | null): AvatarPreset | null {
  if (value === null || !isAvatarPreset(value)) {
    return null;
  }

  return value;
}
