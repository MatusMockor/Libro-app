import { StyleSheet, Text, View } from 'react-native';
import { t } from '../../i18n';
import { lastPageOf } from '../../reading/session-summary';
import type { LoadedSession, ReadingSessionScreen } from '../../reading/use-reading-session';
import { colors, sizes, spacing, typography } from '../../theme/tokens';
import { FormMessage } from '../form-message';
import { OutlineButton } from '../outline-button';
import { PrimaryButton } from '../primary-button';
import { EndSession } from './end-session';
import { MarkedParts } from './marked-parts';
import { PageRecorder } from './page-recorder';
import { PartMarker } from './part-marker';
import { SessionTimer } from './session-timer';
import { TreeCard } from './tree-card';

interface ActiveSessionProps {
  readonly view: LoadedSession;
  readonly screen: ReadingSessionScreen;
}

export function ActiveSession({ view, screen }: ActiveSessionProps) {
  const { session } = view;
  const paused = session.status === 'paused';
  const lastPage = lastPageOf(session);

  return (
    <View style={styles.session}>
      <SessionTimer session={session} receivedAt={view.receivedAt} />
      <Text style={styles.page}>
        {lastPage === undefined
          ? t('reading.session.noPage')
          : t('reading.session.page', { page: lastPage })}
      </Text>
      {paused ? (
        <PrimaryButton
          label={t('reading.session.resume')}
          disabled={screen.busy}
          onPress={() => void screen.transition('resume')}
        />
      ) : (
        <OutlineButton
          label={t('reading.session.pause')}
          disabled={screen.busy}
          onPress={() => void screen.transition('pause')}
        />
      )}
      <View style={styles.tree}>
        <TreeCard
          tree={view.treeBefore}
          height={sizes.treePreview}
          onRetry={() => {
            screen.retryTree('treeBefore');
          }}
        />
        <Text style={styles.hint}>{t('reading.session.treeHint')}</Text>
      </View>
      <PageRecorder paused={paused} disabled={screen.busy} onRecord={screen.recordPage} />
      <PartMarker lastPage={lastPage} disabled={screen.busy} onMark={screen.markPart} />
      <FormMessage message={screen.message} />
      <MarkedParts parts={session.markedParts} />
      <EndSession disabled={screen.busy} onEnd={() => void screen.transition('end')} />
    </View>
  );
}

const styles = StyleSheet.create({
  session: {
    gap: spacing.lg,
  },
  page: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  tree: {
    gap: spacing.xs,
  },
  hint: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
