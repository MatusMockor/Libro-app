import { useRouter } from 'expo-router';
import { FormMessage } from '../../components/form-message';
import { FormScreen } from '../../components/form-screen';
import { GoogleSignInButton } from '../../components/google-sign-in-button';
import { OutlineButton } from '../../components/outline-button';
import { PrimaryButton } from '../../components/primary-button';
import { UnfinishedSignOutNotice } from '../../components/unfinished-sign-out-notice';
import { t } from '../../i18n';
import { useFormProblems } from '../../services/use-form-problems';

export default function WelcomeScreen() {
  const router = useRouter();
  const problems = useFormProblems();

  return (
    <FormScreen title={t('auth.welcome.title')} intro={t('auth.welcome.tagline')}>
      <UnfinishedSignOutNotice />
      <PrimaryButton
        label={t('auth.welcome.register')}
        onPress={() => {
          router.push('/register');
        }}
      />
      <OutlineButton
        label={t('auth.welcome.signIn')}
        onPress={() => {
          router.push('/sign-in');
        }}
      />
      <GoogleSignInButton onProblem={problems.show} />
      <FormMessage message={problems.message} />
    </FormScreen>
  );
}
