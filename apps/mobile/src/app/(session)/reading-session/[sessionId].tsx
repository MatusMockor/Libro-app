import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { FormMessage } from '../../../components/form-message';
import { LoadingScreen } from '../../../components/loading-screen';
import { PrimaryButton } from '../../../components/primary-button';
import { ActiveSession } from '../../../components/reading/active-session';
import { authorsOf } from '../../../components/reading/book-text';
import { ReadingScreen } from '../../../components/reading/reading-screen';
import { SessionSummary } from '../../../components/reading/session-summary';
import { TextButton } from '../../../components/text-button';
import { t } from '../../../i18n';
import { readingProblemText } from '../../../reading/reading-problems';
import { useReadingSession } from '../../../reading/use-reading-session';
import { useScreenPresence } from '../../../reading/use-screen-presence';
import { colors, typography } from '../../../theme/tokens';

export default function ReadingSessionScreen() {
  const router = useRouter();
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const screen = useReadingSession(sessionId);
  const isPresent = useScreenPresence();
  const { view } = screen;

  const close = {
    label: t('reading.session.close'),
    onPress: () => {
      router.dismissTo('/read');
    },
  };

  if (view.kind === 'loading') {
    return <LoadingScreen />;
  }

  if (view.kind === 'failed') {
    return (
      <ReadingScreen title={t('reading.session.loadFailed')} close={close}>
        <FormMessage message={readingProblemText(view.problem)} />
        <PrimaryButton label={t('reading.common.retry')} onPress={screen.retry} />
      </ReadingScreen>
    );
  }

  const { session, book } = view;
  const ended = session.status === 'ended';
  const authors = book === undefined ? '' : authorsOf(book);

  const finish = async () => {
    if ((await screen.finishBook()) && isPresent()) {
      router.replace(`/reading-finished/${session.readingId}`);
    }
  };

  return (
    <ReadingScreen
      title={ended ? t('reading.summary.title') : undefined}
      close={ended ? undefined : close}
    >
      <View>
        <Text accessibilityRole="header" style={styles.book}>
          {book?.title ?? t('reading.session.unknownBook')}
        </Text>
        {authors === '' ? null : <Text style={styles.authors}>{authors}</Text>}
      </View>
      <FormMessage message={screen.message} />
      {ended ? (
        <>
          <SessionSummary
            session={session}
            treeBefore={view.treeBefore}
            treeAfter={view.treeAfter}
          />
          <PrimaryButton
            label={t('reading.summary.finishBook')}
            disabled={screen.busy}
            onPress={() => void finish()}
          />
          <TextButton label={t('reading.summary.done')} onPress={close.onPress} />
        </>
      ) : (
        <ActiveSession view={view} screen={screen} />
      )}
    </ReadingScreen>
  );
}

const styles = StyleSheet.create({
  book: {
    ...typography.heading,
    color: colors.text,
  },
  authors: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});
