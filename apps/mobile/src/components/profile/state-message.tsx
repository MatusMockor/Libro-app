import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing, typography } from '../../theme/tokens';
import { TextButton } from '../text-button';

interface StateMessageProps {
  readonly message: string;
  readonly actionLabel?: string;
  readonly onAction?: () => void;
}

export function StateMessage({ message, actionLabel, onAction }: StateMessageProps) {
  return (
    <View style={styles.box}>
      <Text style={styles.message}>{message}</Text>
      {actionLabel === undefined || onAction === undefined ? null : (
        <TextButton label={actionLabel} onPress={onAction} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xl,
  },
  message: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
