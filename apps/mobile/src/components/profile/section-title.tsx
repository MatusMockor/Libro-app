import { StyleSheet, Text } from 'react-native';
import { colors, typography } from '../../theme/tokens';

export function SectionTitle({ title }: { readonly title: string }) {
  return (
    <Text accessibilityRole="header" style={styles.title}>
      {title}
    </Text>
  );
}

const styles = StyleSheet.create({
  title: {
    ...typography.heading,
    color: colors.text,
  },
});
