import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import type { ApiProblem } from '../../../api';
import { DetailFrame } from '../../../components/home/detail-frame';
import { InlineProblem } from '../../../components/home/state-views';
import { TextArea } from '../../../components/home/text-area';
import { PrimaryButton } from '../../../components/primary-button';
import { INSIGHT_MAX_LENGTH } from '../../../feed/encouragements';
import { codePointLength } from '../../../home/format';
import { t } from '../../../i18n';
import { useAppServices } from '../../../services/app-services-context';
import { useSubmission } from '../../../services/use-submission';
import { colors, typography } from '../../../theme/tokens';

export default function InsightScreen() {
  const { readingId, book } = useLocalSearchParams<{ readingId: string; book?: string }>();
  const router = useRouter();
  const { home } = useAppServices();
  const submission = useSubmission();
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<ApiProblem | undefined>(undefined);
  const length = codePointLength(text.trim());
  const valid = length > 0 && length <= INSIGHT_MAX_LENGTH;

  return (
    <DetailFrame title={t('feed.insightTitle')}>
      <Text style={styles.intro}>
        {book === undefined || book === ''
          ? t('feed.insightIntro')
          : t('feed.insightIntroBook').replace('{book}', book)}
      </Text>
      <TextArea
        label={t('feed.insightLabel')}
        value={text}
        onChangeText={setText}
        maxLength={INSIGHT_MAX_LENGTH}
      />
      <InlineProblem problem={problem} />
      <PrimaryButton
        label={t('feed.insightSubmit')}
        disabled={!valid || submission.busy}
        onPress={() =>
          void submission.run(async () => {
            setProblem(undefined);
            const outcome = await home.encouragements.addInsight(readingId, text.trim());
            if (!outcome.ok) {
              setProblem(outcome.problem);
              return;
            }

            router.back();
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
});
