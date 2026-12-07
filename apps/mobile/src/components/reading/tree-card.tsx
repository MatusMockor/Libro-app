import { StyleSheet, View } from 'react-native';
import type { Outcome } from '../../auth/outcome';
import { t } from '../../i18n';
import type { ReadingTree } from '../../reading/reading-types';
import { TreeView } from '../../tree';
import { colors, radii, sizes, spacing } from '../../theme/tokens';
import { MutedText } from './muted-text';

interface TreeCardProps {
  readonly tree: Outcome<ReadingTree> | undefined;
  readonly height: number;
  readonly grownFrom?: Outcome<ReadingTree> | undefined;
}

export function TreeCard({ tree, height, grownFrom }: TreeCardProps) {
  if (tree === undefined) {
    return null;
  }

  return (
    <View style={styles.card}>
      {tree.ok ? (
        <TreeView
          tree={tree.value.tree}
          height={height}
          grownFrom={grownFrom?.ok === true ? grownFrom.value.tree : undefined}
        />
      ) : (
        <MutedText text={t('reading.session.treeFailed')} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderColor: colors.line,
    borderRadius: radii.lg,
    borderWidth: sizes.hairline,
    backgroundColor: colors.surface,
    padding: spacing.md,
  },
});
