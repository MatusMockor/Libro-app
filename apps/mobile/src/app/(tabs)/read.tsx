import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { MutedText } from '../../components/reading/muted-text';
import { ReadingScreen } from '../../components/reading/reading-screen';
import { PrimaryButton } from '../../components/primary-button';
import { t } from '../../i18n';
import { useOpenSession } from '../../reading/use-open-session';

export default function ReadScreen() {
  const router = useRouter();
  const { state, check } = useOpenSession();
  const open = state.kind === 'open';

  useFocusEffect(
    useCallback(() => {
      void check();
    }, [check]),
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
    </ReadingScreen>
  );
}
