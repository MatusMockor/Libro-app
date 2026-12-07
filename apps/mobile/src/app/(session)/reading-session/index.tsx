import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { BookPicker } from '../../../components/reading/book-picker';
import { ReadingScreen } from '../../../components/reading/reading-screen';
import { FormMessage } from '../../../components/form-message';
import { LoadingScreen } from '../../../components/loading-screen';
import { PrimaryButton } from '../../../components/primary-button';
import { t } from '../../../i18n';
import { useFocusVisit } from '../../../navigation/use-focus-visit';
import { readingProblemText } from '../../../reading/reading-problems';
import type { BookSummary } from '../../../reading/reading-types';
import { startOrResume } from '../../../reading/session-start';
import { useFeedback } from '../../../reading/use-feedback';
import { useOpenSession } from '../../../reading/use-open-session';
import { useAppServices } from '../../../services/app-services-context';
import { useSubmission } from '../../../services/use-submission';

export default function ReadingSessionEntryScreen() {
  const router = useRouter();
  const { sessions } = useAppServices().reading;
  const { state, check } = useOpenSession();
  const feedback = useFeedback();
  const submission = useSubmission();
  const beginVisit = useFocusVisit();

  const checkAndContinue = useCallback(() => {
    const stillHere = beginVisit();
    void check().then((result) => {
      if (result?.kind === 'open' && stillHere()) {
        router.replace(`/reading-session/${result.session.id}`);
      }
    });
  }, [beginVisit, check, router]);

  useFocusEffect(checkAndContinue);

  const close = {
    label: t('reading.picker.close'),
    onPress: () => {
      router.dismissTo('/read');
    },
  };

  if (state.kind === 'checking' || state.kind === 'open') {
    return <LoadingScreen />;
  }

  if (state.kind === 'failed') {
    return (
      <ReadingScreen title={t('reading.picker.title')} close={close}>
        <FormMessage message={readingProblemText(state.problem)} />
        <PrimaryButton label={t('reading.common.retry')} onPress={checkAndContinue} />
      </ReadingScreen>
    );
  }

  const start = (book: BookSummary) =>
    void submission.run(async () => {
      const stillHere = beginVisit();
      feedback.clear();
      const outcome = await startOrResume(sessions, book.id);
      if (!outcome.ok) {
        feedback.showProblem(outcome.problem);

        return;
      }

      if (stillHere()) {
        router.replace(`/reading-session/${outcome.value.id}`);
      }
    });

  return (
    <ReadingScreen title={t('reading.picker.title')} close={close}>
      <FormMessage message={feedback.message} />
      <BookPicker disabled={submission.busy} onPick={start} />
    </ReadingScreen>
  );
}
