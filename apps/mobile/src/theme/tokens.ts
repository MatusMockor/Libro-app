import type { TextStyle } from 'react-native';

export const colors = {
  paper: '#F8F3EB',
  line: '#E8DFD2',
  lineStrong: '#D6CABA',
  primary: '#9A3E22',
  primaryPressed: '#7E3119',
  onPrimary: '#F8F3EB',
  text: '#2A1F1A',
  textSecondary: '#5E514A',
  textMuted: '#6C5F57',
  saffron: '#D9A23B',
  saffronDark: '#8A6410',
  leaf: '#6F7F45',
  leafLight: '#B3BE86',
  leafDark: '#5F7A3A',
  surface: '#FFFCF7',
  error: '#A3261C',
  errorSurface: '#F7E1DC',
  bark: '#6B4A35',
  barkLight: '#9C7B62',
  blossom: '#F1D9A0',
} as const;

export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radii = {
  sm: 6,
  md: 10,
  lg: 16,
  xl: 24,
  full: 999,
} as const;

export const sizes = {
  readTabButton: 64,
  inputHeight: 48,
  hairline: 1,
  formMaxWidth: 480,
  profileAvatarSmall: 40,
  profileAvatarMedium: 64,
  profileAvatarLarge: 96,
  profilePhotoThumb: 120,
  profileMultilineHeight: 96,
  profileAvatarRing: 3,
  treeThumb: 140,
  treePreview: 220,
  treeLarge: 300,
  starButton: 44,
  photoPreview: 120,
  minTouchTarget: 44,
  multilineInputHeight: 144,
} as const;

export const typography = {
  display: { fontSize: 32, lineHeight: 40, fontWeight: '700' },
  title: { fontSize: 24, lineHeight: 32, fontWeight: '700' },
  heading: { fontSize: 18, lineHeight: 24, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400' },
  timer: { fontSize: 48, lineHeight: 56, fontWeight: '300', fontVariant: ['tabular-nums'] },
} as const satisfies Record<string, TextStyle>;

export type ColorToken = keyof typeof colors;
export type SpacingToken = keyof typeof spacing;
export type RadiusToken = keyof typeof radii;
export type SizeToken = keyof typeof sizes;
export type TypographyToken = keyof typeof typography;
