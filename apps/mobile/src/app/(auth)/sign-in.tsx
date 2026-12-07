import { useRouter } from 'expo-router';
import { useState } from 'react';
import { hasProblems, signInProblems } from '../../auth/credential-rules';
import { FormMessage } from '../../components/form-message';
import { FormScreen } from '../../components/form-screen';
import { GoogleSignInButton } from '../../components/google-sign-in-button';
import { PrimaryButton } from '../../components/primary-button';
import { TextButton } from '../../components/text-button';
import { TextField } from '../../components/text-field';
import { t } from '../../i18n';
import { useAppServices } from '../../services/app-services-context';
import { useFormProblems } from '../../services/use-form-problems';
import { useSubmission } from '../../services/use-submission';

export default function SignInScreen() {
  const router = useRouter();
  const { emailAuth } = useAppServices();
  const problems = useFormProblems();
  const submission = useSubmission();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const submit = () =>
    submission.run(async () => {
      const entered = { email: email.trim(), password };
      const invalid = signInProblems(entered);
      if (hasProblems(invalid)) {
        problems.showFields(invalid);

        return;
      }

      problems.clear();
      const outcome = await emailAuth.signIn(entered);
      if (!outcome.ok) {
        problems.show(outcome.problem);
      }
    });

  return (
    <FormScreen title={t('auth.signIn.title')}>
      <TextField
        label={t('auth.fields.email')}
        value={email}
        onChangeText={setEmail}
        error={problems.fields.email}
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
      />
      <TextField
        label={t('auth.fields.password')}
        value={password}
        onChangeText={setPassword}
        error={problems.fields.password}
        autoComplete="current-password"
        secureTextEntry
        textContentType="password"
        onSubmitEditing={() => void submit()}
      />
      <FormMessage message={problems.message} />
      <PrimaryButton
        label={t('auth.signIn.submit')}
        disabled={submission.busy}
        onPress={() => void submit()}
      />
      <GoogleSignInButton onProblem={problems.show} />
      <TextButton
        label={t('auth.signIn.forgotPassword')}
        onPress={() => {
          router.push('/forgot-password');
        }}
      />
      <TextButton
        label={t('auth.signIn.noAccount')}
        onPress={() => {
          router.replace('/register');
        }}
      />
    </FormScreen>
  );
}
