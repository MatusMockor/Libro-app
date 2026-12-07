import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, Text } from 'react-native';
import { bookAuthors, bookTitle, fill } from '../../data/format';
import type { GrowingTree, TreeStage } from '../../home/growing-trees';
import { useRefreshMember, type RefreshGroup } from '../../home/refresh-group';
import { useRemote, type Remote } from '../../data/use-remote';
import { t, type MessageKey } from '../../i18n';
import { useAppServices } from '../../services/app-services-context';
import { colors, sizes, typography } from '../../theme/tokens';
import { TreeView } from '../../tree';
import { Card } from './card';
import { Section } from './section';
import { SmallButton } from './small-button';
import { EmptyState, RemoteView } from './state-views';

interface GrowingTreeSectionProps {
  readonly refreshGroup: RefreshGroup;
}

export function GrowingTreeSection({ refreshGroup }: GrowingTreeSectionProps) {
  const { home } = useAppServices();
  const load = useCallback(() => home.growingTrees.latest(), [home]);
  const remote = useRemote(load);
  useRefreshMember(refreshGroup, remote.reload);

  return (
    <Section title={t('home.treeTitle')}>
      <TreeBody remote={remote} />
    </Section>
  );
}

function TreeBody({ remote }: { readonly remote: Remote<GrowingTree | undefined> }) {
  return (
    <RemoteView remote={remote}>
      {(tree) => (tree === undefined ? <NoGrowingTree /> : <GrowingTreeCard tree={tree} />)}
    </RemoteView>
  );
}

const STAGE_LABELS: Readonly<Record<TreeStage, MessageKey>> = {
  seed: 'home.stage.seed',
  sapling: 'home.stage.sapling',
  young: 'home.stage.young',
  mature: 'home.stage.mature',
};

function stageLabel(stage: string): string {
  const key = Object.hasOwn(STAGE_LABELS, stage) ? STAGE_LABELS[stage as TreeStage] : undefined;

  return t(key ?? 'home.stage.unknown');
}

export function GrowingTreeCard({ tree }: { readonly tree: GrowingTree }) {
  const authors = bookAuthors(tree.book);
  const stage = stageLabel(tree.reading.tree.stage);
  const title = bookTitle(tree.book);

  return (
    <Card>
      <TreeView
        tree={tree.reading.tree}
        height={sizes.treeThumb}
        accessibilityLabel={fill('home.treeLabel', { stage, title })}
      />
      <Text style={styles.stage}>{stage}</Text>
      <Text style={styles.book}>{title}</Text>
      {authors === undefined ? null : <Text style={styles.meta}>{authors}</Text>}
      <Text style={styles.meta}>
        {fill('home.countedSessions', {
          count: tree.reading.tree.stats.countedSessions,
        })}
      </Text>
    </Card>
  );
}

function NoGrowingTree() {
  const router = useRouter();

  return (
    <Card>
      <EmptyState message={t('home.treeEmpty')} />
      <SmallButton
        label={t('home.startReading')}
        tone="primary"
        onPress={() => {
          router.push('/read');
        }}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  stage: {
    ...typography.label,
    color: colors.leafDark,
  },
  book: {
    ...typography.heading,
    color: colors.text,
  },
  meta: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
