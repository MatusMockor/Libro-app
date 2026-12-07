import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { BookPicker } from '../../../components/reading/book-picker';
import { ReadingScreen } from '../../../components/reading/reading-screen';
import { FormMessage } from '../../../components/form-message';
import { LoadingScreen } from '../../../components/loading-screen';
import { PrimaryButton } from '../../../components/primary-button';
import { t } from '../../../i18n';
import { readingProblemText } from '../../../reading/reading-problems';
import type { BookSummary } from '../../../reading/reading-types';
import { startOrResume } from '../../../reading/session-start';
import { useFeedback } from '../../../reading/use-feedback';
import { useOpenSession } from '../../../reading/use-open-session';
import { useScreenPresence } from '../../../reading/use-screen-presence';
import { useAppServices } from '../../../services/app-services-context';
import { useSubmission } from '../../../services/use-submission';

export default function ReadingSessionEntryScreen() {
  const router = useRouter();
  const { sessions } = useAppServices().reading;
  const openSession = useOpenSession();
  const { state, check } = openSession;
  const feedback = useFeedback();
  const submission = useSubmission();
  const isPresent = useScreenPresence();

  useEffect(() => {
    void check();
  }, [check]);

  useEffect(() => {
    if (state.kind === 'open') {
      router.replace(`/reading-session/${state.session.id}`);
    }
  }, [state, router]);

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
        <PrimaryButton label={t('reading.common.retry')} onPress={openSession.retry} />
      </ReadingScreen>
    );
  }

  const start = (book: BookSummary) =>
    void submission.run(async () => {
      feedback.clear();
      const outcome = await startOrResume(sessions, book.id);
      if (!outcome.ok) {
        feedback.showProblem(outcome.problem);

        return;
      }

      if (isPresent()) {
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
