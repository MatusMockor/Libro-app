import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import type { Post, ReactionOption } from '../../feed/activity-feed';
import { bookLine, formatDate } from '../../home/format';
import type { PostResponseControl } from '../../home/use-post-responses';
import { t } from '../../i18n';
import { colors, spacing, typography } from '../../theme/tokens';
import { TextButton } from '../text-button';
import { Card } from './card';
import { Photo } from './photo';
import { PostReactions } from './post-reactions';
import { ReaderLabel } from './reader-label';

interface PostCardProps {
  readonly post: Post;
  readonly myUserId: string | undefined;
  readonly reactionOptions: readonly ReactionOption[];
  readonly control: PostResponseControl;
}

export function PostCard({ post, myUserId, reactionOptions, control }: PostCardProps) {
  const router = useRouter();

  return (
    <Card>
      <View style={styles.header}>
        <ReaderLabel profile={post.author} />
        <Text style={styles.date}>{formatDate(post.createdAt)}</Text>
      </View>
      {post.text === '' ? null : <Text style={styles.text}>{post.text}</Text>}
      {post.photos.length === 0 ? null : (
        <View style={styles.photos}>
          {post.photos.map((photo) => (
            <Photo
              key={photo.mediaId}
              photo={photo}
              label={t('feed.photo')}
              onRetry={() => {
                control.refreshPhotos(post.id);
              }}
            />
          ))}
        </View>
      )}
      {post.book === null ? null : <Text style={styles.meta}>{bookLine(post.book)}</Text>}
      {post.place === null ? null : <Text style={styles.meta}>{post.place}</Text>}
      <PostReactions post={post} reactionOptions={reactionOptions} control={control} />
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
  report: {
    alignSelf: 'flex-end',
  },
});
