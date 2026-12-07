import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { ApiProblem } from '../../api';
import type { Outcome } from '../../auth/outcome';
import type { AttendanceStatus, ClubEvent } from '../../club-events/club-events';
import { t } from '../../i18n';
import { useAppServices } from '../../services/app-services-context';
import { useSubmission } from '../../services/use-submission';
import { colors, spacing, typography } from '../../theme/tokens';
import { SmallButton } from './small-button';
import { InlineProblem } from './state-views';

const STALE_EVENT_PROBLEMS: ReadonlySet<string> = new Set([
  'club_event_ended',
  'club_event_cancelled',
]);

interface RsvpButtonsProps {
  readonly event: ClubEvent;
  readonly open: boolean;
  readonly onAnswered: () => Promise<void>;
}

export function RsvpButtons({ event, open, onAnswered }: RsvpButtonsProps) {
  const { home } = useAppServices();
  const submission = useSubmission();
  const [problem, setProblem] = useState<ApiProblem | undefined>(undefined);

  const send = (request: () => Promise<Outcome<void>>) =>
    void submission.run(async () => {
      setProblem(undefined);
      const outcome = await request();
      if (!outcome.ok) {
        setProblem(outcome.problem);
        if (STALE_EVENT_PROBLEMS.has(outcome.problem.code)) {
          await onAnswered();
        }
        return;
      }

      await onAnswered();
    });

  const withdraw = () => {
    send(() => home.clubEvents.withdraw(event.id));
  };

  const answer = (status: AttendanceStatus) => {
    if (event.myAttendance === status) {
      withdraw();
      return;
    }

    send(() => home.clubEvents.respond(event.id, status));
  };

  if (!open) {
    if (event.myAttendance === null) {
      return <InlineProblem problem={problem} />;
    }

    return (
      <View style={styles.box}>
        <SmallButton label={t('events.withdraw')} disabled={submission.busy} onPress={withdraw} />
        <InlineProblem problem={problem} />
      </View>
    );
  }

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
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});
