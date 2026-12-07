import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { t } from '../i18n';
import { useAppServices, useSignOutUnfinished } from '../services/app-services-context';
import { useSubmission } from '../services/use-submission';
import { colors, sizes, spacing } from '../theme/tokens';
import { FormMessage } from './form-message';
import { OutlineButton } from './outline-button';

export function UnfinishedSignOutNotice() {
  const { session } = useAppServices();
  const unfinished = useSignOutUnfinished();
  const submission = useSubmission();
  const [retryFailed, setRetryFailed] = useState(false);
  if (!unfinished) {
    return null;
  }

  return (
    <SafeAreaView edges={['top']} style={styles.banner}>
      <View style={styles.content}>
        <FormMessage message={t(retryFailed ? 'signOut.retryFailed' : 'signOut.unfinished')} />
        <OutlineButton
          label={t('signOut.retry')}
          disabled={submission.busy}
          onPress={() => {
            void submission.run(async () => {
              const outcome = await session.retrySignOut();
              setRetryFailed(!outcome.ok);
            });
          }}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: colors.paper,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
  },
  content: {
    alignSelf: 'center',
    gap: spacing.md,
    maxWidth: sizes.formMaxWidth,
    width: '100%',
  },
});
