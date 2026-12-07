import { useRouter } from 'expo-router';
import { FormScreen } from '../../components/form-screen';
import { OutlineButton } from '../../components/outline-button';
import { PrimaryButton } from '../../components/primary-button';
import { TextButton } from '../../components/text-button';
import { t } from '../../i18n';
import { useAppServices } from '../../services/app-services-context';
import { useSubmission } from '../../services/use-submission';

export default function SettingsScreen() {
  const router = useRouter();
  const { session } = useAppServices();
  const submission = useSubmission();

  return (
    <FormScreen title={t('settings.title')}>
      <PrimaryButton
        label={t('settings.signOut')}
        disabled={submission.busy}
        onPress={() =>
          void submission.run(async () => {
            await session.signOut();
          })
        }
      />
      <OutlineButton
        label={t('profile.privacy')}
        onPress={() => {
          router.push('/profile-privacy');
        }}
      />
      <OutlineButton
        label={t('settings.deleteAccount')}
        onPress={() => {
          router.push('/delete-account');
        }}
      />
      <TextButton
        label={t('common.back')}
        onPress={() => {
          router.back();
        }}
      />
    </FormScreen>
  );
}
