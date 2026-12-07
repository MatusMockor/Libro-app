import { useRouter } from 'expo-router';
import { useState } from 'react';
import { emailProblem } from '../../auth/credential-rules';
import { FormMessage } from '../../components/form-message';
import { FormScreen } from '../../components/form-screen';
import { PrimaryButton } from '../../components/primary-button';
import { TextButton } from '../../components/text-button';
import { TextField } from '../../components/text-field';
import { t } from '../../i18n';
import { useAppServices } from '../../services/app-services-context';
import { useFormProblems } from '../../services/use-form-problems';
import { useSubmission } from '../../services/use-submission';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { passwordRecovery } = useAppServices();
  const problems = useFormProblems();
  const submission = useSubmission();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);

  const submit = () =>
    submission.run(async () => {
      setSent(false);
      const entered = email.trim();
      const invalid = emailProblem(entered);
      if (invalid !== undefined) {
        problems.showFields({ email: invalid });

        return;
      }

      problems.clear();
      const outcome = await passwordRecovery.request(entered);
      if (!outcome.ok) {
        problems.show(outcome.problem);

        return;
      }

      setSent(true);
    });

  return (
    <FormScreen title={t('auth.forgotPassword.title')} intro={t('auth.forgotPassword.intro')}>
      <TextField
        label={t('auth.fields.email')}
        value={email}
        onChangeText={setEmail}
        error={problems.fields.email}
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        onSubmitEditing={() => void submit()}
      />
      <FormMessage message={problems.message} />
      <FormMessage message={sent ? t('auth.forgotPassword.sent') : undefined} tone="info" />
      <PrimaryButton
        label={t('auth.forgotPassword.submit')}
        disabled={submission.busy}
        onPress={() => void submit()}
      />
      <TextButton
        label={t('auth.forgotPassword.backToSignIn')}
        onPress={() => {
          router.dismissTo('/sign-in');
        }}
      />
    </FormScreen>
  );
}
