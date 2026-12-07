import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Post, ReactionOption } from '../../feed/activity-feed';
import { translateWith } from '../../home/format';
import { reactedByMe, type PostResponseControl } from '../../home/use-post-responses';
import { t } from '../../i18n';
import { colors, radii, sizes, spacing, typography } from '../../theme/tokens';
import { InlineProblem } from './state-views';

interface PostReactionsProps {
  readonly post: Post;
  readonly reactionOptions: readonly ReactionOption[];
  readonly control: PostResponseControl;
}

export function PostReactions({ post, reactionOptions, control }: PostReactionsProps) {
  const [picking, setPicking] = useState(false);
  const busy = control.isPending(post.id);
  const likes = translateWith('feed.likeCount', { count: post.likeCount });

  return (
    <View style={styles.box}>
      <View style={styles.row}>
        <Chip
          label={likes}
          accessibilityLabel={likes}
          selected={post.likedByMe}
          disabled={busy}
          onPress={() => {
            control.toggleLike(post);
          }}
        />
        {post.reactions.map((reaction) => {
          const label = translateWith('feed.reactionCount', {
            emoji: reaction.emoji,
            count: reaction.count,
          });

          return (
            <Chip
              key={reaction.key}
              label={label}
              accessibilityLabel={label}
              selected={reaction.reactedByMe}
              disabled={busy}
              onPress={() => {
                control.toggleReaction(post, reaction);
              }}
            />
          );
        })}
        {reactionOptions.length === 0 ? null : (
          <Chip
            label={t('feed.react')}
            accessibilityLabel={t('feed.react')}
            selected={picking}
            disabled={busy}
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
              accessibilityLabel={translateWith('feed.reactWith', { emoji: option.emoji })}
              selected={reactedByMe(post, option.key)}
              disabled={busy}
              onPress={() => {
                setPicking(false);
                control.toggleReaction(post, option);
              }}
            />
          ))}
        </View>
      ) : null}
      <InlineProblem problem={control.problemOf(post.id)} />
    </View>
  );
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
    justifyContent: 'center',
    minHeight: sizes.minTouchTarget,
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
