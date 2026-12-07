import { StyleSheet, Text } from 'react-native';
import { colors, typography } from '../../theme/tokens';

type CardTextTone = 'title' | 'body' | 'muted';

interface CardTextProps {
  readonly children: string;
  readonly tone?: CardTextTone;
}

export function CardText({ children, tone = 'body' }: CardTextProps) {
  if (children === '') {
    return null;
  }

  return <Text style={styles[tone]}>{children}</Text>;
}

const styles = StyleSheet.create({
  title: {
    ...typography.heading,
    color: colors.text,
  },
  body: {
    ...typography.body,
    color: colors.textSecondary,
  },
  muted: {
    ...typography.caption,
    color: colors.textMuted,
  },
});
