import { Pressable, StyleSheet, Text, View } from 'react-native';
import { t } from '../../i18n';
import { genreLabel } from '../../profile/labels';
import type { ProfileView } from '../../profile/profile-types';
import { authorsOf, fill, handleOf } from '../../profile/text-format';
import { colors, spacing, typography } from '../../theme/tokens';
import { Avatar } from './avatar';
import { Chip } from './chip';
import { ChipGroup } from './chip-group';
import { OfficialBadge } from './official-badge';
import { SectionTitle } from './section-title';

interface ProfileHeaderProps {
  readonly profile: ProfileView;
  readonly onFollowers: () => void;
  readonly onFollowing: () => void;
}

export function ProfileHeader({ profile, onFollowers, onFollowing }: ProfileHeaderProps) {
  const name = profile.displayName ?? profile.handle;
  const genres = profile.favouriteGenres.flatMap((genre) => {
    const label = genreLabel(genre);

    return label === undefined ? [] : [{ genre, label: t(label) }];
  });

  return (
    <View style={styles.header}>
      <View style={styles.identity}>
        <Avatar avatar={profile.avatar} preset={profile.avatarPreset} name={name} size="large" />
        <View style={styles.names}>
          <Text accessibilityRole="header" style={styles.name}>
            {name}
          </Text>
          <Text style={styles.handle}>{handleOf(profile.handle)}</Text>
          {profile.official ? <OfficialBadge /> : null}
        </View>
      </View>
      <View style={styles.counts}>
        <Count label={t('profile.followers')} value={profile.followerCount} onPress={onFollowers} />
        <Count
          label={t('profile.following')}
          value={profile.followingCount}
          onPress={onFollowing}
        />
      </View>
      {profile.bio === null ? null : <Text style={styles.body}>{profile.bio}</Text>}
      {profile.favouriteQuote === null ? null : (
        <Detail
          label={t('profile.favouriteQuote')}
          value={fill('profile.format.quote', { quote: profile.favouriteQuote })}
        />
      )}
      {profile.favouriteCafe === null ? null : (
        <Detail label={t('profile.favouriteCafe')} value={profile.favouriteCafe} />
      )}
      {genres.length === 0 ? null : (
        <View style={styles.block}>
          <SectionTitle title={t('profile.genres')} />
          <ChipGroup>
            {genres.map(({ genre, label }) => (
              <Chip key={genre} label={label} />
            ))}
          </ChipGroup>
        </View>
      )}
      {profile.topBooks.length === 0 ? null : (
        <View style={styles.block}>
          <SectionTitle title={t('profile.topBooks')} />
          {profile.topBooks.map((book, index) => (
            <Text key={book.id} style={styles.body}>
              {fill('profile.format.rankedBook', { rank: index + 1, title: book.title })}
              <Text style={styles.authors}>
                {fill('profile.format.bookAuthors', { authors: authorsOf(book) })}
              </Text>
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

interface CountProps {
  readonly label: string;
  readonly value: number;
  readonly onPress: () => void;
}

function Count({ label, value, onPress }: CountProps) {
  return (
    <Pressable
      accessibilityLabel={fill('profile.format.count', { label, count: value })}
      accessibilityRole="button"
      onPress={onPress}
      style={styles.count}
    >
      <Text style={styles.countValue}>{value}</Text>
      <Text style={styles.countLabel}>{label}</Text>
    </Pressable>
  );
}

function Detail({ label, value }: { readonly label: string; readonly value: string }) {
  return (
    <View style={styles.detail}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.body}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.lg,
  },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  names: {
    flex: 1,
    gap: spacing.xs,
  },
  name: {
    ...typography.title,
    color: colors.text,
  },
  handle: {
    ...typography.body,
    color: colors.textMuted,
  },
  counts: {
    flexDirection: 'row',
    gap: spacing.xl,
  },
  count: {
    gap: spacing.xxs,
  },
  countValue: {
    ...typography.heading,
    color: colors.text,
  },
  countLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  body: {
    ...typography.body,
    color: colors.text,
  },
  authors: {
    color: colors.textMuted,
  },
  block: {
    gap: spacing.sm,
  },
  detail: {
    gap: spacing.xxs,
  },
  detailLabel: {
    ...typography.label,
    color: colors.textSecondary,
  },
});
