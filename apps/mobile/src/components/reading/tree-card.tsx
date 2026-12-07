import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { t } from '../../i18n';
import { readingProblemText } from '../../reading/reading-problems';
import { loadedTreeOf, type TreeSlot } from '../../reading/tree-slot';
import { TreeView } from '../../tree';
import { colors, radii, sizes, spacing } from '../../theme/tokens';
import { TextButton } from '../text-button';
import { MutedText } from './muted-text';

interface TreeCardProps {
  readonly tree: TreeSlot;
  readonly height: number;
  readonly grownFrom?: TreeSlot | undefined;
  readonly onRetry?: (() => void) | undefined;
}

export function TreeCard({ tree, height, grownFrom, onRetry }: TreeCardProps) {
  if (tree.kind === 'absent') {
    return null;
  }

  return (
    <View style={[styles.card, { minHeight: height }]}>
      <TreeContent tree={tree} height={height} grownFrom={grownFrom} onRetry={onRetry} />
    </View>
  );
}

function TreeContent({ tree, height, grownFrom, onRetry }: TreeCardProps) {
  if (tree.kind !== 'loaded') {
    return <ActivityIndicator accessibilityLabel={t('common.loading')} color={colors.primary} />;
  }

  if (!tree.tree.ok) {
    return (
      <View style={styles.failed}>
        <MutedText
          text={readingProblemText(tree.tree.problem) ?? t('reading.session.treeFailed')}
        />
        {onRetry === undefined ? null : (
          <TextButton label={t('reading.common.retry')} onPress={onRetry} />
        )}
      </View>
    );
  }

  const before = grownFrom === undefined ? undefined : loadedTreeOf(grownFrom);

  return <TreeView tree={tree.tree.value.tree} height={height} grownFrom={before?.tree} />;
}

const styles = StyleSheet.create({
  card: {
    justifyContent: 'center',
    borderColor: colors.line,
    borderRadius: radii.lg,
    borderWidth: sizes.hairline,
    backgroundColor: colors.surface,
    padding: spacing.md,
  },
  failed: {
    gap: spacing.xs,
  },
});
