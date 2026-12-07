import { StyleSheet, Text } from 'react-native';
import { colors, typography } from '../../theme/tokens';

export function MutedText({ text }: { readonly text: string }) {
  return <Text style={styles.text}>{text}</Text>;
}

const styles = StyleSheet.create({
  text: {
    ...typography.body,
    color: colors.textMuted,
  },
});
