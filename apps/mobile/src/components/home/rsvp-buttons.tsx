import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { ApiProblem } from '../../api';
import type { AttendanceStatus, ClubEvent } from '../../club-events/club-events';
import { t } from '../../i18n';
import { useAppServices } from '../../services/app-services-context';
import { useSubmission } from '../../services/use-submission';
import { colors, spacing, typography } from '../../theme/tokens';
import { SmallButton } from './small-button';
import { InlineProblem } from './state-views';

interface RsvpButtonsProps {
  readonly event: ClubEvent;
  readonly onAnswered: () => Promise<void>;
}

export function RsvpButtons({ event, onAnswered }: RsvpButtonsProps) {
  const { home } = useAppServices();
  const submission = useSubmission();
  const [problem, setProblem] = useState<ApiProblem | undefined>(undefined);

  const answer = (status: AttendanceStatus) =>
    void submission.run(async () => {
      setProblem(undefined);
      const outcome =
        event.myAttendance === status
          ? await home.clubEvents.withdraw(event.id)
          : await home.clubEvents.respond(event.id, status);
      if (!outcome.ok) {
        setProblem(outcome.problem);
        return;
      }

      await onAnswered();
    });

  return (
    <View style={styles.box}>
      <Text style={styles.hint}>{t('events.rsvpHint')}</Text>
      <View style={styles.row}>
        <SmallButton
          label={t('events.going')}
          selected={event.myAttendance === 'going'}
          disabled={submission.busy}
          onPress={() => {
            answer('going');
          }}
        />
        <SmallButton
          label={t('events.maybe')}
          selected={event.myAttendance === 'maybe'}
          disabled={submission.busy}
          onPress={() => {
            answer('maybe');
          }}
        />
      </View>
      <InlineProblem problem={problem} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: spacing.sm,
  },
  hint: {
    ...typography.caption,
    color: colors.textMuted,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
});
