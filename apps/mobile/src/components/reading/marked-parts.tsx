import { StyleSheet, Text, View } from 'react-native';
import { t } from '../../i18n';
import type { MarkedPart } from '../../reading/reading-types';
import { fill } from '../../reading/text';
import { colors, spacing, typography } from '../../theme/tokens';
import { partKindLabel } from './part-labels';
import { SectionTitle } from './section-title';

export function MarkedParts({ parts }: { readonly parts: readonly MarkedPart[] }) {
  if (parts.length === 0) {
    return null;
  }

  return (
    <View style={styles.list}>
      <SectionTitle label={t('reading.session.markedParts')} />
      {parts.map((part) => (
        <Text key={part.id} style={styles.part}>
          {fill('reading.session.markedPart', {
            kind: t(partKindLabel(part.kind)),
            from: part.fromPage,
            to: part.toPage,
          })}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.xs,
  },
  part: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
