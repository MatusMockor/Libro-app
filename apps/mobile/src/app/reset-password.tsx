import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import type { LocalSignOut } from '../auth/auth-services';
import { newPasswordProblem } from '../auth/credential-rules';
import { FormMessage } from '../components/form-message';
import { FormScreen } from '../components/form-screen';
import { PrimaryButton } from '../components/primary-button';
import { TextButton } from '../components/text-button';
import { TextField } from '../components/text-field';
import { t } from '../i18n';
import { useAppServices, useAuthStatus } from '../services/app-services-context';
import { useFormProblems } from '../services/use-form-problems';
import { useSubmission } from '../services/use-submission';

export default function ResetPasswordScreen() {
  const router = useRouter();
  const { token } = useLocalSearchParams<{ token?: string }>();

  if (typeof token !== 'string' || token === '') {
    return (
      <FormScreen title={t('auth.resetPassword.title')}>
        <FormMessage message={t('auth.resetPassword.missingToken')} />
        <PrimaryButton
          label={t('common.back')}
          onPress={() => {
            router.replace('/');
          }}
        />
      </FormScreen>
    );
  }

  return <ResetPasswordForm key={token} token={token} />;
}

function ResetPasswordForm({ token }: { readonly token: string }) {
  const router = useRouter();
  const { passwordRecovery } = useAppServices();
  const signedIn = useAuthStatus() === 'signedIn';
  const problems = useFormProblems('new');
  const submission = useSubmission();
  const [password, setPassword] = useState('');
  const [completed, setCompleted] = useState<LocalSignOut>();

  const leave = () => {
    router.replace(signedIn ? '/' : '/sign-in');
  };

  if (completed !== undefined) {
    return (
      <FormScreen title={t('auth.resetPassword.title')}>
        <FormMessage
          message={signedIn ? t('auth.resetPassword.doneSignedIn') : t('auth.resetPassword.done')}
          tone="info"
        />
        <FormMessage
          message={completed === 'failed' ? t('auth.resetPassword.deviceNotSignedOut') : undefined}
        />
        <PrimaryButton
          label={signedIn ? t('common.back') : t('auth.resetPassword.continue')}
          onPress={leave}
        />
      </FormScreen>
    );
  }

  const submit = () =>
    submission.run(async () => {
      const invalid = newPasswordProblem(password);
      if (invalid !== undefined) {
        problems.showFields({ password: invalid });

        return;
      }

      problems.clear();
      const outcome = await passwordRecovery.complete(token, password);
      if (!outcome.ok) {
        problems.show(outcome.problem);

        return;
      }

      setCompleted(outcome.value.localSignOut);
    });

  return (
    <FormScreen title={t('auth.resetPassword.title')} intro={t('auth.resetPassword.intro')}>
      <TextField
        label={t('auth.fields.newPassword')}
        value={password}
        onChangeText={setPassword}
        error={problems.fields.password}
        hint={t('auth.fields.passwordHint')}
        autoComplete="new-password"
        secureTextEntry
        textContentType="newPassword"
        onSubmitEditing={() => void submit()}
      />
      <FormMessage message={problems.message} />
      <PrimaryButton
        label={t('auth.resetPassword.submit')}
        disabled={submission.busy}
        onPress={() => void submit()}
      />
      <TextButton
        label={signedIn ? t('common.back') : t('auth.forgotPassword.backToSignIn')}
        onPress={leave}
      />
    </FormScreen>
  );
}
