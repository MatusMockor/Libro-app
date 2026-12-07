import { useRouter } from 'expo-router';
import { PrimaryButton } from '../../components/primary-button';
import { ScreenPlaceholder } from '../../components/screen-placeholder';
import { t } from '../../i18n';

export default function ReadScreen() {
  const router = useRouter();

  return (
    <ScreenPlaceholder title={t('screens.read.title')}>
      <PrimaryButton
        label={t('screens.read.startSession')}
        onPress={() => {
          router.push('/reading-session');
        }}
      />
    </ScreenPlaceholder>
  );
}
