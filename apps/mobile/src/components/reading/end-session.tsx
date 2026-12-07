import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { t } from '../../i18n';
import { colors, radii, spacing, typography } from '../../theme/tokens';
import { OutlineButton } from '../outline-button';
import { PrimaryButton } from '../primary-button';
import { TextButton } from '../text-button';

interface EndSessionProps {
  readonly disabled: boolean;
  readonly onEnd: () => void;
}

export function EndSession({ disabled, onEnd }: EndSessionProps) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <OutlineButton
        label={t('reading.session.end')}
        disabled={disabled}
        onPress={() => {
          setConfirming(true);
        }}
      />
    );
  }

  return (
    <View style={styles.confirm}>
      <Text style={styles.question}>{t('reading.session.endConfirm')}</Text>
      <PrimaryButton
        label={t('reading.session.endConfirmYes')}
        disabled={disabled}
        onPress={onEnd}
      />
      <TextButton
        label={t('reading.session.endConfirmNo')}
        disabled={disabled}
        onPress={() => {
          setConfirming(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  confirm: {
    gap: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.line,
    padding: spacing.lg,
  },
  question: {
    ...typography.body,
    color: colors.text,
  },
});
