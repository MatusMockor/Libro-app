import { StyleSheet, Text, View } from 'react-native';
import { t } from '../../i18n';
import { durationOf } from '../../reading/duration';
import type { ReadingSession } from '../../reading/reading-types';
import { growthLines, pagesRead } from '../../reading/session-summary';
import { loadedTreeOf, type TreeSlot } from '../../reading/tree-slot';
import type { GrowthBaseline } from '../../reading/use-reading-session';
import { growthBetween } from '../../tree';
import { colors, radii, sizes, spacing, typography } from '../../theme/tokens';
import { SectionTitle } from './section-title';
import { TreeCard } from './tree-card';

interface SessionSummaryProps {
  readonly session: ReadingSession;
  readonly treeBefore: TreeSlot;
  readonly treeAfter: TreeSlot;
  readonly growthBaseline: GrowthBaseline;
  readonly onRetryTree: () => void;
}

export function SessionSummary({
  session,
  treeBefore,
  treeAfter,
  growthBaseline,
  onRetryTree,
}: SessionSummaryProps) {
  const growth = growthOf(growthBaseline, treeBefore, treeAfter);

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

function growthOf(
  baseline: GrowthBaseline,
  treeBefore: TreeSlot,
  treeAfter: TreeSlot,
): readonly string[] {
  if (baseline === 'unavailable') {
    return [t('reading.summary.growthUnavailable')];
  }

  const before = loadedTreeOf(treeBefore);
  const after = loadedTreeOf(treeAfter);
  if (baseline === 'none' || before === undefined || after === undefined) {
    return [];
  }

  return growthLines(growthBetween(before.tree, after.tree));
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
