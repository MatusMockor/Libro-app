import { t } from '../../i18n';
import { stageLabel } from '../../profile/labels';
import type { TreeBook, TreeEntry } from '../../profile/profile-types';
import { authorsOf, fill, formatDate } from '../../data/format';
import { sizes } from '../../theme/tokens';
import { TreeView } from '../../tree';
import { Card } from './card';
import { CardText } from './card-text';

interface TreeCardProps {
  readonly entry: TreeEntry;
  readonly onPress: () => void;
}

export function TreeCard({ entry, onPress }: TreeCardProps) {
  const label = treeLabelOf(entry);

  return (
    <Card accessibilityLabel={label} onPress={onPress}>
      <TreeView tree={entry.tree.tree} height={sizes.treeThumb} accessibilityLabel={label} />
      <CardText tone="title">{treeBookTitle(entry.book)}</CardText>
      <CardText>{treeBookAuthors(entry.book)}</CardText>
      <CardText tone="muted">{treeStatusOf(entry)}</CardText>
    </Card>
  );
}

export function treeLabelOf(entry: TreeEntry): string {
  return fill('profile.tree.cardLabel', {
    title: treeBookTitle(entry.book),
    status: treeStatusOf(entry),
  });
}

export function treeBookTitle(book: TreeBook): string {
  if (book.kind === 'found') {
    return book.book.title;
  }

  return t(book.kind === 'missing' ? 'profile.unknownBook' : 'profile.tree.bookUnavailable');
}

export function treeBookAuthors(book: TreeBook): string {
  return book.kind === 'found' ? authorsOf(book.book) : '';
}

export function treeStatusOf(entry: TreeEntry): string {
  const stage = t(stageLabel(entry.tree.tree.stage));
  const state =
    entry.tree.finishedAt === null
      ? t('profile.tree.growing')
      : fill('profile.tree.finishedOn', { date: formatDate(entry.tree.finishedAt) });

  return fill('profile.tree.status', { stage, state });
}
