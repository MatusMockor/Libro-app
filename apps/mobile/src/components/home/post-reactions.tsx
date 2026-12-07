import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ApiProblem } from '../../api';
import type { Outcome } from '../../auth/outcome';
import type { Post, ReactionOption } from '../../feed/activity-feed';
import { withLike, withReaction } from '../../feed/post-changes';
import { t } from '../../i18n';
import { useAppServices } from '../../services/app-services-context';
import { useSubmission } from '../../services/use-submission';
import { colors, radii, sizes, spacing, typography } from '../../theme/tokens';
import { InlineProblem } from './state-views';

interface PostReactionsProps {
  readonly post: Post;
  readonly reactionOptions: readonly ReactionOption[];
  readonly onPostChanged: (post: Post) => void;
}

export function PostReactions({ post, reactionOptions, onPostChanged }: PostReactionsProps) {
  const { home } = useAppServices();
  const submission = useSubmission();
  const [problem, setProblem] = useState<ApiProblem | undefined>(undefined);
  const [picking, setPicking] = useState(false);

  const send = (request: () => Promise<Outcome<void>>, changed: Post) =>
    void submission.run(async () => {
      setProblem(undefined);
      const outcome = await request();
      if (!outcome.ok) {
        setProblem(outcome.problem);
        return;
      }

      onPostChanged(changed);
    });

  const toggleLike = () => {
    const liked = !post.likedByMe;
    send(
      () => (liked ? home.postResponses.like(post.id) : home.postResponses.unlike(post.id)),
      withLike(post, liked),
    );
  };

  const toggleReaction = (option: ReactionOption) => {
    const reacted = !reactedByMe(post, option.key);
    setPicking(false);
    send(
      () =>
        reacted
          ? home.postResponses.react(post.id, option.key)
          : home.postResponses.unreact(post.id, option.key),
      withReaction(post, option, reacted, reactionOptions),
    );
  };

  return (
    <View style={styles.box}>
      <View style={styles.row}>
        <Chip
          label={`${t('feed.like')} ${post.likeCount.toString()}`}
          accessibilityLabel={t('feed.like')}
          selected={post.likedByMe}
          disabled={submission.busy}
          onPress={toggleLike}
        />
        {post.reactions.map((reaction) => (
          <Chip
            key={reaction.key}
            label={`${reaction.emoji} ${reaction.count.toString()}`}
            accessibilityLabel={`${reaction.emoji} ${reaction.count.toString()}`}
            selected={reaction.reactedByMe}
            disabled={submission.busy}
            onPress={() => {
              toggleReaction(reaction);
            }}
          />
        ))}
        {reactionOptions.length === 0 ? null : (
          <Chip
            label={t('feed.react')}
            accessibilityLabel={t('feed.react')}
            selected={picking}
            disabled={submission.busy}
            onPress={() => {
              setPicking((open) => !open);
            }}
          />
        )}
      </View>
      {picking ? (
        <View style={styles.row}>
          {reactionOptions.map((option) => (
            <Chip
              key={option.key}
              label={option.emoji}
              accessibilityLabel={t('feed.reactWith').replace('{emoji}', option.emoji)}
              selected={reactedByMe(post, option.key)}
              disabled={submission.busy}
              onPress={() => {
                toggleReaction(option);
              }}
            />
          ))}
        </View>
      ) : null}
      <InlineProblem problem={problem} />
    </View>
  );
}

function reactedByMe(post: Post, key: string): boolean {
  return post.reactions.some((reaction) => reaction.key === key && reaction.reactedByMe);
}

interface ChipProps {
  readonly label: string;
  readonly accessibilityLabel: string;
  readonly selected: boolean;
  readonly disabled: boolean;
  readonly onPress: () => void;
}

function Chip({ label, accessibilityLabel, selected, disabled, onPress }: ChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      hitSlop={spacing.xs}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, selected && styles.selected, pressed && styles.pressed]}
    >
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    borderColor: colors.line,
    borderRadius: radii.full,
    borderWidth: sizes.hairline,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    backgroundColor: colors.paper,
  },
  selected: {
    borderColor: colors.saffron,
    backgroundColor: colors.surface,
  },
  pressed: {
    backgroundColor: colors.line,
  },
  label: {
    ...typography.label,
    color: colors.text,
  },
});
