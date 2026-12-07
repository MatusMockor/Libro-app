import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { t } from '../../i18n';
import type { TreeOwner } from '../../profile/profile-services';
import { treeFactsOf } from '../../profile/tree-facts';
import { useRemote } from '../../data/use-remote';
import { useAppServices } from '../../services/app-services-context';
import { colors, sizes, spacing, typography } from '../../theme/tokens';
import { TreeView } from '../../tree';
import { Card } from './card';
import { CardText } from './card-text';
import { ProfileScreenFrame } from './profile-screen-frame';
import { RemoteView } from './remote-view';
import { StateMessage } from './state-message';
import { treeBookAuthors, treeBookTitle, treeLabelOf, treeStatusOf } from './tree-card';

interface TreeDetailProps {
  readonly owner: TreeOwner;
  readonly readingId: string;
}

export function TreeDetail({ owner, readingId }: TreeDetailProps) {
  const { profile } = useAppServices();
  const ownerId = owner.kind === 'me' ? undefined : owner.userId;
  const entry = useRemote(
    useCallback(
      () =>
        profile.forests.tree(
          ownerId === undefined ? { kind: 'me' } : { kind: 'user', userId: ownerId },
          readingId,
        ),
      [profile, ownerId, readingId],
    ),
  );

  return (
    <ProfileScreenFrame title={t('profile.tree.title')}>
      <RemoteView
        remote={entry}
        failedMessage={t('profile.tree.loadFailed')}
        notFoundMessage={t('profile.tree.notFound')}
      >
        {(shown) => (
          <View style={styles.content}>
            <Card>
              <TreeView
                tree={shown.tree.tree}
                height={sizes.treeLarge}
                accessibilityLabel={treeLabelOf(shown)}
              />
              <CardText tone="title">{treeBookTitle(shown.book)}</CardText>
              <CardText>{treeBookAuthors(shown.book)}</CardText>
              <CardText tone="muted">{treeStatusOf(shown)}</CardText>
            </Card>
            {shown.book.kind === 'unavailable' ? (
              <StateMessage
                message={t('profile.tree.bookUnavailable')}
                actionLabel={t('profile.retry')}
                onAction={() => void entry.reload()}
              />
            ) : null}
            <View style={styles.facts}>
              {treeFactsOf(shown.tree).map((fact) => (
                <View key={fact.label} style={styles.fact}>
                  <Text style={styles.factLabel}>{t(fact.label)}</Text>
                  <Text style={styles.factValue}>{fact.value}</Text>
                </View>
              ))}
            </View>
          </View>
        )}
      </RemoteView>
    </ProfileScreenFrame>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.lg,
  },
  facts: {
    gap: spacing.sm,
  },
  fact: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  factLabel: {
    ...typography.body,
    color: colors.textSecondary,
  },
  factValue: {
    ...typography.label,
    color: colors.text,
  },
});
