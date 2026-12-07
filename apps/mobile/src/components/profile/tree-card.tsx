import { t } from '../../i18n';
import type { TreeEntry } from '../../profile/forest';
import { stageLabel } from '../../profile/labels';
import { authorsOf, fill, formatDate } from '../../profile/text-format';
import { Card } from './card';
import { CardText } from './card-text';

interface TreeCardProps {
  readonly entry: TreeEntry;
  readonly onPress: () => void;
}

export function TreeCard({ entry, onPress }: TreeCardProps) {
  const title = entry.book?.title ?? t('profile.unknownBook');

  return (
    <Card accessibilityLabel={`${title}, ${treeStatusOf(entry)}`} onPress={onPress}>
      <CardText tone="title">{title}</CardText>
      <CardText>{entry.book === null ? '' : authorsOf(entry.book)}</CardText>
      <CardText tone="muted">{treeStatusOf(entry)}</CardText>
    </Card>
  );
}

export function treeStatusOf(entry: TreeEntry): string {
  const stage = t(stageLabel(entry.tree.tree.stage));
  if (entry.tree.finishedAt === null) {
    return `${stage} · ${t('profile.tree.growing')}`;
  }

  return `${stage} · ${fill('profile.tree.finishedOn', { date: formatDate(entry.tree.finishedAt) })}`;
}
