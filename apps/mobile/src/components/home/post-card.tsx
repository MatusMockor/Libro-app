import { useRouter } from 'expo-router';
import { Image, StyleSheet, Text, View } from 'react-native';
import type { Post, ReactionOption } from '../../feed/activity-feed';
import { bookAuthors, bookTitle, formatDate } from '../../home/format';
import { t } from '../../i18n';
import { colors, radii, spacing, typography } from '../../theme/tokens';
import { TextButton } from '../text-button';
import { Card } from './card';
import { PostReactions } from './post-reactions';
import { ReaderLabel } from './reader-label';

interface PostCardProps {
  readonly post: Post;
  readonly myUserId: string | undefined;
  readonly reactionOptions: readonly ReactionOption[];
  readonly onPostChanged: (post: Post) => void;
}

export function PostCard({ post, myUserId, reactionOptions, onPostChanged }: PostCardProps) {
  const router = useRouter();
  const authors = bookAuthors(post.book);

  return (
    <Card>
      <View style={styles.header}>
        <ReaderLabel profile={post.author} />
        <Text style={styles.date}>{formatDate(post.createdAt)}</Text>
      </View>
      {post.text === '' ? null : <Text style={styles.text}>{post.text}</Text>}
      <PostPhotos post={post} />
      {post.book === null ? null : (
        <Text style={styles.meta}>
          {authors === undefined ? bookTitle(post.book) : `${bookTitle(post.book)} · ${authors}`}
        </Text>
      )}
      {post.place === null ? null : <Text style={styles.meta}>{post.place}</Text>}
      <PostReactions post={post} reactionOptions={reactionOptions} onPostChanged={onPostChanged} />
      {myUserId === undefined || post.authorId === myUserId ? null : (
        <View style={styles.report}>
          <TextButton
            label={t('feed.report')}
            onPress={() => {
              router.push(`/report-post/${post.id}`);
            }}
          />
        </View>
      )}
    </Card>
  );
}

function PostPhotos({ post }: { readonly post: Post }) {
  if (post.photos.length === 0) {
    return null;
  }

  return (
    <View style={styles.photos}>
      {post.photos.map((photo) => (
        <Image
          key={photo.mediaId}
          accessibilityIgnoresInvertColors
          accessibilityLabel={t('feed.photo')}
          source={{ uri: photo.variants.medium.url }}
          style={[styles.photo, { aspectRatio: aspectRatioOf(photo) }]}
        />
      ))}
    </View>
  );
}

function aspectRatioOf(photo: Post['photos'][number]): number {
  if (photo.width <= 0 || photo.height <= 0) {
    return 1;
  }

  return photo.width / photo.height;
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  date: {
    ...typography.caption,
    color: colors.textMuted,
  },
  text: {
    ...typography.body,
    color: colors.text,
  },
  meta: {
    ...typography.label,
    color: colors.textSecondary,
  },
  photos: {
    gap: spacing.sm,
  },
  photo: {
    width: '100%',
    borderRadius: radii.md,
    backgroundColor: colors.line,
  },
  report: {
    alignSelf: 'flex-end',
  },
});
