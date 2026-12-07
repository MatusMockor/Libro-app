import { useRouter } from 'expo-router';
import { OutlineButton } from '../../components/outline-button';
import { ScreenPlaceholder } from '../../components/screen-placeholder';
import { t } from '../../i18n';

export default function ProfileScreen() {
  const router = useRouter();

  return (
    <ScreenPlaceholder title={t('screens.profile.title')}>
      <OutlineButton
        label={t('screens.profile.settings')}
        onPress={() => {
          router.push('/settings');
        }}
      />
    </ScreenPlaceholder>
  );
}
