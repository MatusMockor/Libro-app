import { StyleSheet, Text, View } from 'react-native';
import { t, type MessageKey } from '../../i18n';
import { clockOf } from '../../reading/duration';
import type { ReadingSession } from '../../reading/reading-types';
import { useDisplayedSeconds } from '../../reading/use-displayed-seconds';
import { colors, spacing, typography } from '../../theme/tokens';

const STATUS_LABELS: ReadonlyMap<string, MessageKey> = new Map<string, MessageKey>([
  ['active', 'reading.session.status.active'],
  ['paused', 'reading.session.status.paused'],
  ['ended', 'reading.session.status.ended'],
]);

interface SessionTimerProps {
  readonly session: ReadingSession;
  readonly receivedAt: number;
}

export function SessionTimer({ session, receivedAt }: SessionTimerProps) {
  const seconds = useDisplayedSeconds(session, receivedAt);

  return (
    <View style={styles.timer}>
      <Text style={styles.status}>
        {t(STATUS_LABELS.get(session.status) ?? 'reading.session.status.other')}
      </Text>
      <Text
        accessibilityLabel={t('reading.session.timerLabel', { time: clockOf(seconds) })}
        style={styles.clock}
      >
        {clockOf(seconds)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  timer: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  status: {
    ...typography.label,
    color: colors.textSecondary,
  },
  clock: {
    ...typography.timer,
    color: colors.text,
  },
});
