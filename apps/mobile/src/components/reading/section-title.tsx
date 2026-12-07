import { StyleSheet, Text } from 'react-native';
import { colors, typography } from '../../theme/tokens';

export function SectionTitle({ label }: { readonly label: string }) {
  return (
    <Text accessibilityRole="header" style={styles.title}>
      {label}
    </Text>
  );
}

const styles = StyleSheet.create({
  title: {
    ...typography.heading,
    color: colors.text,
  },
});
