import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { ApiProblem } from '../../../api';
import { ChoiceList } from '../../../components/home/choice-list';
import { DetailFrame } from '../../../components/home/detail-frame';
import { InlineProblem } from '../../../components/home/state-views';
import { TextArea } from '../../../components/home/text-area';
import { FormMessage } from '../../../components/form-message';
import { PrimaryButton } from '../../../components/primary-button';
import { TextButton } from '../../../components/text-button';
import {
  REPORT_REASONS,
  REPORT_TEXT_MAX_LENGTH,
  type ReportReason,
} from '../../../feed/post-reports';
import { codePointLength } from '../../../home/format';
import { t, type MessageKey } from '../../../i18n';
import { useAppServices } from '../../../services/app-services-context';
import { useSubmission } from '../../../services/use-submission';
import { colors, spacing, typography } from '../../../theme/tokens';

const REASON_LABELS: Readonly<Record<ReportReason, MessageKey>> = {
  spam: 'feed.reportReason.spam',
  offensive: 'feed.reportReason.offensive',
  inappropriate: 'feed.reportReason.inappropriate',
  other: 'feed.reportReason.other',
};

const REASON_OPTIONS = REPORT_REASONS.map((value) => ({ value, label: t(REASON_LABELS[value]) }));

export default function ReportPostScreen() {
  const { postId } = useLocalSearchParams<{ postId: string }>();
  const router = useRouter();
  const { home } = useAppServices();
  const submission = useSubmission();
  const [reason, setReason] = useState<ReportReason | undefined>(undefined);
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<ApiProblem | undefined>(undefined);
  const [sent, setSent] = useState(false);
  const back = () => {
    router.back();
  };

  if (sent) {
    return (
      <DetailFrame title={t('feed.reportTitle')}>
        <FormMessage message={t('feed.reportSent')} tone="info" />
        <TextButton label={t('common.back')} onPress={back} />
      </DetailFrame>
    );
  }

  const valid = reason !== undefined && codePointLength(text.trim()) <= REPORT_TEXT_MAX_LENGTH;

  return (
    <DetailFrame title={t('feed.reportTitle')}>
      <Text style={styles.intro}>{t('feed.reportIntro')}</Text>
      <View style={styles.reasons}>
        <ChoiceList options={REASON_OPTIONS} selected={reason} onSelect={setReason} />
      </View>
      <TextArea
        label={t('feed.reportText')}
        value={text}
        onChangeText={setText}
        maxLength={REPORT_TEXT_MAX_LENGTH}
      />
      <InlineProblem problem={problem} />
      <PrimaryButton
        label={t('feed.reportSubmit')}
        disabled={!valid || submission.busy}
        onPress={() =>
          void submission.run(async () => {
            if (reason === undefined) {
              return;
            }

            setProblem(undefined);
            const outcome = await home.postReports.report(postId, reason, text);
            if (!outcome.ok) {
              setProblem(outcome.problem);
              return;
            }

            setSent(true);
          })
        }
      />
    </DetailFrame>
  );
}

const styles = StyleSheet.create({
  intro: {
    ...typography.body,
    color: colors.textSecondary,
  },
  reasons: {
    gap: spacing.sm,
  },
});
