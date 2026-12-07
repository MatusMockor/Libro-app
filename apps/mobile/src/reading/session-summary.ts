import { t } from '../i18n';
import type { TreeGrowth } from '../tree';
import type { ReadingSession } from './reading-types';
import { fill, plural, type PluralForms } from './text';

const GROWTH_FORMS: readonly (readonly [keyof Omit<TreeGrowth, 'counted'>, PluralForms])[] = [
  [
    'branches',
    {
      one: 'reading.growth.branch.one',
      few: 'reading.growth.branch.few',
      many: 'reading.growth.branch.many',
    },
  ],
  [
    'leaves',
    {
      one: 'reading.growth.leaf.one',
      few: 'reading.growth.leaf.few',
      many: 'reading.growth.leaf.many',
    },
  ],
  [
    'flowers',
    {
      one: 'reading.growth.flower.one',
      few: 'reading.growth.flower.few',
      many: 'reading.growth.flower.many',
    },
  ],
  [
    'twigs',
    {
      one: 'reading.growth.twig.one',
      few: 'reading.growth.twig.few',
      many: 'reading.growth.twig.many',
    },
  ],
  [
    'fruits',
    {
      one: 'reading.growth.fruit.one',
      few: 'reading.growth.fruit.few',
      many: 'reading.growth.fruit.many',
    },
  ],
];

export function pagesRead(session: ReadingSession): string {
  const first = session.checkpoints[0];
  const last = session.checkpoints.at(-1);
  if (first === undefined || last === undefined) {
    return t('reading.summary.noPages');
  }

  if (first.page === last.page) {
    return fill('reading.summary.singlePage', { page: last.page });
  }

  return fill('reading.summary.pageRange', { from: first.page, to: last.page });
}

export function lastPageOf(session: ReadingSession): number | undefined {
  return session.checkpoints.at(-1)?.page;
}

export function growthLines(growth: TreeGrowth | undefined): readonly string[] {
  if (growth === undefined) {
    return [];
  }

  if (!growth.counted) {
    return [t('reading.summary.notCounted')];
  }

  const lines = GROWTH_FORMS.flatMap(([part, forms]) =>
    growth[part] > 0 ? [plural(growth[part], forms)] : [],
  );

  return lines.length === 0 ? [t('reading.summary.strengthened')] : lines;
}
