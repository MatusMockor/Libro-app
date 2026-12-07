import type { MessageKey } from '../i18n';
import type { ReadingTree } from './profile-types';
import { formatDuration } from '../data/format';

export interface TreeFact {
  readonly label: MessageKey;
  readonly value: string;
}

const DECORATION_LABELS = {
  insight: 'profile.tree.insights',
  congratulation: 'profile.tree.congratulations',
  group_reading: 'profile.tree.groupReadings',
} as const;

type DecorationKind = keyof typeof DECORATION_LABELS;

const DECORATION_KINDS = Object.keys(DECORATION_LABELS) as DecorationKind[];

export function treeFactsOf(reading: ReadingTree): readonly TreeFact[] {
  const { stats, decorations } = reading.tree;
  const decorationFacts = DECORATION_KINDS.flatMap((kind) => {
    const count = decorations.filter((decoration) => decoration.kind === kind).length;

    return count === 0 ? [] : [{ label: DECORATION_LABELS[kind], value: String(count) }];
  });

  return [
    { label: 'profile.tree.sessions', value: String(stats.countedSessions) },
    { label: 'profile.tree.readingTime', value: formatDuration(stats.countedSeconds) },
    ...decorationFacts,
  ];
}
