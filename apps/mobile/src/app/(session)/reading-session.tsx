import { useRouter } from 'expo-router';
import { PrimaryButton } from '../../components/primary-button';
import { ScreenPlaceholder } from '../../components/screen-placeholder';
import { t } from '../../i18n';

export default function ReadingSessionScreen() {
  const router = useRouter();

  return (
    <ScreenPlaceholder title={t('screens.readingSession.title')}>
      <PrimaryButton
        label={t('screens.readingSession.close')}
        onPress={() => {
          router.dismissTo('/read');
        }}
      />
    </ScreenPlaceholder>
  );
}
