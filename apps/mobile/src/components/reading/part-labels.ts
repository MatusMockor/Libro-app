import type { MessageKey } from '../../i18n';

export const PART_KIND_LABELS: ReadonlyMap<string, MessageKey> = new Map<string, MessageKey>([
  ['good', 'reading.session.kind.good'],
  ['slow', 'reading.session.kind.slow'],
  ['skipped', 'reading.session.kind.skipped'],
]);

export function partKindLabel(kind: string): MessageKey {
  return PART_KIND_LABELS.get(kind) ?? 'reading.session.kind.other';
}
