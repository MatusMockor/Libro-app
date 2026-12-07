import { StyleSheet, Text, View } from 'react-native';
import { t } from '../../i18n';
import { durationOf } from '../../reading/duration';
import type { ReadingSession } from '../../reading/reading-types';
import { growthLines, pagesRead } from '../../reading/session-summary';
import { loadedTreeOf, type TreeSlot } from '../../reading/tree-slot';
import { growthBetween } from '../../tree';
import { colors, radii, sizes, spacing, typography } from '../../theme/tokens';
import { SectionTitle } from './section-title';
import { TreeCard } from './tree-card';

interface SessionSummaryProps {
  readonly session: ReadingSession;
  readonly treeBefore: TreeSlot;
  readonly treeAfter: TreeSlot;
  readonly onRetryTree: () => void;
}

export function SessionSummary({
  session,
  treeBefore,
  treeAfter,
  onRetryTree,
}: SessionSummaryProps) {
  const before = loadedTreeOf(treeBefore);
  const after = loadedTreeOf(treeAfter);
  const growth =
    before === undefined || after === undefined
      ? []
      : growthLines(growthBetween(before.tree, after.tree));

  return (
    <View style={styles.summary}>
      <View style={styles.facts}>
        <Fact label={t('reading.summary.time')} value={durationOf(session.activeSeconds)} />
        <Fact label={t('reading.summary.pages')} value={pagesRead(session)} />
      </View>
      <TreeCard
        tree={treeAfter}
        grownFrom={treeBefore}
        height={sizes.treeLarge}
        onRetry={onRetryTree}
      />
      {growth.length === 0 ? null : (
        <View style={styles.growth}>
          <SectionTitle label={t('reading.summary.grew')} />
          {growth.map((line) => (
            <Text key={line} style={styles.line}>
              {line}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

function Fact({ label, value }: { readonly label: string; readonly value: string }) {
  return (
    <View style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  summary: {
    gap: spacing.lg,
  },
  facts: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  fact: {
    flex: 1,
    gap: spacing.xxs,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderWidth: sizes.hairline,
    padding: spacing.md,
  },
  factLabel: {
    ...typography.caption,
    color: colors.textMuted,
  },
  factValue: {
    ...typography.heading,
    color: colors.text,
  },
  growth: {
    gap: spacing.xs,
  },
  line: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
