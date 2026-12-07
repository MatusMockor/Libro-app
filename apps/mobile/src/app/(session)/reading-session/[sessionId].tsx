import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { FormMessage } from '../../../components/form-message';
import { LoadingScreen } from '../../../components/loading-screen';
import { OutlineButton } from '../../../components/outline-button';
import { PrimaryButton } from '../../../components/primary-button';
import { ActiveSession } from '../../../components/reading/active-session';
import { authorsOf } from '../../../components/reading/book-text';
import { MutedText } from '../../../components/reading/muted-text';
import { ReadingScreen } from '../../../components/reading/reading-screen';
import { SessionSummary } from '../../../components/reading/session-summary';
import { TextButton } from '../../../components/text-button';
import { t } from '../../../i18n';
import { useFocusVisit } from '../../../navigation/use-focus-visit';
import { readingProblemText } from '../../../reading/reading-problems';
import {
  useReadingSession,
  type BookSlot,
  type LoadedSession,
  type ReadingSessionScreen,
} from '../../../reading/use-reading-session';
import { colors, spacing, typography } from '../../../theme/tokens';

export default function ReadingSessionRoute() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();

  return <ReadingSessionScreenOf key={sessionId} sessionId={sessionId} />;
}

function ReadingSessionScreenOf({ sessionId }: { readonly sessionId: string }) {
  const router = useRouter();
  const screen = useReadingSession(sessionId);
  const beginVisit = useFocusVisit();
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

  const { session } = view;
  const ended = session.status === 'ended';
  const running = isRunning(session.status);

  const finish = async () => {
    const stillHere = beginVisit();
    if ((await screen.finishBook()) && stillHere()) {
      router.replace(`/reading-finished/${session.readingId}`);
    }
  };

  return (
    <ReadingScreen
      title={ended ? t('reading.summary.title') : undefined}
      close={ended ? undefined : close}
    >
      <BookHeading book={view.book} />
      {running ? null : <FormMessage message={screen.message} />}
      <RefreshNotice view={view} screen={screen} />
      {ended ? (
        <>
          <SessionSummary
            session={session}
            treeBefore={view.treeBefore}
            treeAfter={view.treeAfter}
            growthBaseline={view.growthBaseline}
            onRetryTree={() => {
              screen.retryTree('treeAfter');
            }}
          />
          <PrimaryButton
            label={t('reading.summary.finishBook')}
            disabled={screen.busy}
            onPress={() => void finish()}
          />
          <TextButton label={t('reading.summary.done')} onPress={close.onPress} />
        </>
      ) : (
        <SessionControls view={view} screen={screen} />
      )}
    </ReadingScreen>
  );
}

function SessionControls({
  view,
  screen,
}: {
  readonly view: LoadedSession;
  readonly screen: ReadingSessionScreen;
}) {
  if (isRunning(view.session.status)) {
    return <ActiveSession view={view} screen={screen} />;
  }

  return (
    <View style={styles.unknown}>
      <MutedText text={t('reading.session.unknownStatus')} />
      <OutlineButton
        label={t('reading.session.refresh')}
        disabled={screen.busy}
        onPress={() => void screen.refresh()}
      />
    </View>
  );
}

function RefreshNotice({
  view,
  screen,
}: {
  readonly view: LoadedSession;
  readonly screen: ReadingSessionScreen;
}) {
  if (view.refreshProblem === undefined) {
    return null;
  }

  return (
    <View style={styles.notice}>
      <FormMessage message={t('reading.session.refreshFailed')} />
      <MutedText text={readingProblemText(view.refreshProblem) ?? ''} />
      <OutlineButton
        label={t('reading.session.refresh')}
        disabled={screen.busy}
        onPress={() => void screen.refresh()}
      />
    </View>
  );
}

function BookHeading({ book }: { readonly book: BookSlot }) {
  if (book.kind === 'loading') {
    return null;
  }

  const authors = book.kind === 'known' ? authorsOf(book.book) : '';

  return (
    <View>
      <Text accessibilityRole="header" style={styles.book}>
        {book.kind === 'known' ? book.book.title : t('reading.session.unknownBook')}
      </Text>
      {authors === '' ? null : <Text style={styles.authors}>{authors}</Text>}
    </View>
  );
}

function isRunning(status: string): boolean {
  return status === 'active' || status === 'paused';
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
  unknown: {
    gap: spacing.md,
  },
  notice: {
    gap: spacing.sm,
  },
});
