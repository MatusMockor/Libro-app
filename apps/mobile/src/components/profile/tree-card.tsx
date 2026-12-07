import { t } from '../../i18n';
import { stageLabel } from '../../profile/labels';
import type { TreeBook, TreeEntry } from '../../profile/profile-types';
import { authorsOf, fill, formatDate } from '../../profile/text-format';
import { Card } from './card';
import { CardText } from './card-text';

interface TreeCardProps {
  readonly entry: TreeEntry;
  readonly onPress: () => void;
}

export function TreeCard({ entry, onPress }: TreeCardProps) {
  const title = treeBookTitle(entry.book);
  const status = treeStatusOf(entry);

  return (
    <Card accessibilityLabel={fill('profile.tree.cardLabel', { title, status })} onPress={onPress}>
      <CardText tone="title">{title}</CardText>
      <CardText>{treeBookAuthors(entry.book)}</CardText>
      <CardText tone="muted">{status}</CardText>
    </Card>
  );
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
