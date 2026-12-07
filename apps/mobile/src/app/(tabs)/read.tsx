import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import { FormMessage } from '../../components/form-message';
import { OutlineButton } from '../../components/outline-button';
import { BookRow } from '../../components/reading/book-row';
import { MutedText } from '../../components/reading/muted-text';
import { ReadingScreen } from '../../components/reading/reading-screen';
import { SectionTitle } from '../../components/reading/section-title';
import { PrimaryButton } from '../../components/primary-button';
import { t } from '../../i18n';
import { readingProblemText } from '../../reading/reading-problems';
import { useOpenSession } from '../../reading/use-open-session';
import { useRecentlyFinished } from '../../reading/use-recently-finished';
import { spacing } from '../../theme/tokens';

export default function ReadScreen() {
  const router = useRouter();
  const { state, check } = useOpenSession();
  const recentlyFinished = useRecentlyFinished();
  const checkFinished = recentlyFinished.check;
  const open = state.kind === 'open';

  useFocusEffect(
    useCallback(() => {
      void check();
      void checkFinished();
    }, [check, checkFinished]),
  );

  return (
    <ReadingScreen title={t('reading.read.title')} subtitle={t('reading.read.intro')}>
      {open ? <MutedText text={t('reading.read.openSession')} /> : null}
      <PrimaryButton
        label={open ? t('reading.read.continue') : t('reading.read.start')}
        onPress={() => {
          router.push('/reading-session');
        }}
      />
      {recentlyFinished.readings.length === 0 && recentlyFinished.problem === undefined ? null : (
        <View style={styles.section}>
          <SectionTitle label={t('reading.read.finished')} />
          {recentlyFinished.problem === undefined ? (
            <MutedText text={t('reading.read.finishedHint')} />
          ) : (
            <>
              <FormMessage message={readingProblemText(recentlyFinished.problem)} />
              <OutlineButton
                label={t('reading.common.retry')}
                onPress={() => void checkFinished()}
              />
            </>
          )}
          {recentlyFinished.readings.map((reading) => (
            <BookRow
              key={reading.readingId}
              book={
                reading.book ?? {
                  id: reading.readingId,
                  title: t('reading.session.unknownBook'),
                  authors: [],
                }
              }
              disabled={false}
              onPress={() => {
                router.push(`/reading-finished/${reading.readingId}`);
              }}
            />
          ))}
        </View>
      )}
    </ReadingScreen>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.sm,
  },
});
