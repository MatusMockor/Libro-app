import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { ApiProblem } from '../../../api';
import { DetailFrame } from '../../../components/home/detail-frame';
import { SmallButton } from '../../../components/home/small-button';
import { InlineProblem } from '../../../components/home/state-views';
import { TextArea } from '../../../components/home/text-area';
import { PrimaryButton } from '../../../components/primary-button';
import { INSIGHT_MAX_LENGTH } from '../../../feed/encouragements';
import { normalizedText, textLength, translateWith } from '../../../home/format';
import { useFocusVisit } from '../../../navigation/use-focus-visit';
import { useSafeBack } from '../../../home/use-safe-back';
import { t } from '../../../i18n';
import { useAppServices } from '../../../services/app-services-context';
import { useSubmission } from '../../../services/use-submission';
import { colors, spacing, typography } from '../../../theme/tokens';

const READING_FINISHED = 'reading_finished';

export default function InsightScreen() {
  const { readingId, book } = useLocalSearchParams<{ readingId: string; book?: string }>();
  const { home } = useAppServices();
  const back = useSafeBack();
  const beginVisit = useFocusVisit();
  const submission = useSubmission();
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<ApiProblem | undefined>(undefined);
  const length = textLength(text);
  const valid = length > 0 && length <= INSIGHT_MAX_LENGTH;

  return (
    <DetailFrame title={t('feed.insightTitle')}>
      <Text style={styles.intro}>
        {book === undefined || book === ''
          ? t('feed.insightIntro')
          : translateWith('feed.insightIntroBook', { book })}
      </Text>
      <TextArea
        label={t('feed.insightLabel')}
        value={text}
        onChangeText={setText}
        maxLength={INSIGHT_MAX_LENGTH}
      />
      <InlineProblem problem={problem} />
      {problem?.code === READING_FINISHED ? <CongratulateInstead readingId={readingId} /> : null}
      <PrimaryButton
        label={t('feed.insightSubmit')}
        disabled={!valid || submission.busy}
        onPress={() =>
          void submission.run(async () => {
            const stillHere = beginVisit();
            setProblem(undefined);
            const outcome = await home.encouragements.addInsight(readingId, normalizedText(text));
            if (!outcome.ok) {
              setProblem(outcome.problem);
              return;
            }

            if (stillHere()) {
              back();
            }
          })
        }
      />
    </DetailFrame>
  );
}

function CongratulateInstead({ readingId }: { readonly readingId: string }) {
  const { home } = useAppServices();
  const submission = useSubmission();
  const [problem, setProblem] = useState<ApiProblem | undefined>(undefined);
  const [done, setDone] = useState(false);

  if (done) {
    return <Text style={styles.done}>{t('feed.congratulated')}</Text>;
  }

  return (
    <View style={styles.instead}>
      <SmallButton
        label={t('feed.congratulateFinished')}
        disabled={submission.busy}
        onPress={() =>
          void submission.run(async () => {
            setProblem(undefined);
            const outcome = await home.encouragements.congratulate(readingId);
            if (!outcome.ok) {
              setProblem(outcome.problem);
              return;
            }

            setDone(true);
          })
        }
      />
      <InlineProblem problem={problem} />
    </View>
  );
}

const styles = StyleSheet.create({
  intro: {
    ...typography.body,
    color: colors.textSecondary,
  },
  instead: {
    gap: spacing.xs,
  },
  done: {
    ...typography.label,
    color: colors.leafDark,
  },
});
