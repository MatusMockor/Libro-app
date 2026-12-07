import { StyleSheet, Text } from 'react-native';
import { colors, radii, spacing, typography } from '../theme/tokens';

interface FormMessageProps {
  readonly message: string | undefined;
  readonly tone?: 'error' | 'info';
}

export function FormMessage({ message, tone = 'error' }: FormMessageProps) {
  if (message === undefined) {
    return null;
  }

  return (
    <Text
      accessibilityLiveRegion="polite"
      role={tone === 'error' ? 'alert' : 'status'}
      style={[styles.message, tone === 'error' ? styles.error : styles.info]}
    >
      {message}
    </Text>
  );
}

const styles = StyleSheet.create({
  message: {
    ...typography.body,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  error: {
    backgroundColor: colors.errorSurface,
    color: colors.error,
  },
  info: {
    backgroundColor: colors.line,
    color: colors.text,
  },
});
