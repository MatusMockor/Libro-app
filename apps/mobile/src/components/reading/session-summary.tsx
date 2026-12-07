import { StyleSheet, Text, View } from 'react-native';
import type { Outcome } from '../../auth/outcome';
import { t } from '../../i18n';
import { durationOf } from '../../reading/duration';
import type { ReadingSession, ReadingTree } from '../../reading/reading-types';
import { growthLines, pagesRead } from '../../reading/session-summary';
import { growthBetween } from '../../tree';
import { colors, radii, sizes, spacing, typography } from '../../theme/tokens';
import { SectionTitle } from './section-title';
import { TreeCard } from './tree-card';

interface SessionSummaryProps {
  readonly session: ReadingSession;
  readonly treeBefore: Outcome<ReadingTree> | undefined;
  readonly treeAfter: Outcome<ReadingTree> | undefined;
}

export function SessionSummary({ session, treeBefore, treeAfter }: SessionSummaryProps) {
  const growth =
    treeBefore?.ok === true && treeAfter?.ok === true
      ? growthLines(growthBetween(treeBefore.value.tree, treeAfter.value.tree))
      : [];

  return (
    <View style={styles.summary}>
      <View style={styles.facts}>
        <Fact label={t('reading.summary.time')} value={durationOf(session.activeSeconds)} />
        <Fact label={t('reading.summary.pages')} value={pagesRead(session)} />
      </View>
      <TreeCard tree={treeAfter} grownFrom={treeBefore} height={sizes.treeLarge} />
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
