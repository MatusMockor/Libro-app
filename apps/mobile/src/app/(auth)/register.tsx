import { useRouter } from 'expo-router';
import { useState } from 'react';
import { hasProblems, registrationProblems } from '../../auth/credential-rules';
import { FormMessage } from '../../components/form-message';
import { FormScreen } from '../../components/form-screen';
import { PrimaryButton } from '../../components/primary-button';
import { TextButton } from '../../components/text-button';
import { TextField } from '../../components/text-field';
import { t } from '../../i18n';
import { useAppServices } from '../../services/app-services-context';
import { useFormProblems } from '../../services/use-form-problems';
import { useSubmission } from '../../services/use-submission';

export default function RegisterScreen() {
  const router = useRouter();
  const { emailAuth } = useAppServices();
  const problems = useFormProblems('new');
  const submission = useSubmission();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const submit = () =>
    submission.run(async () => {
      const entered = { email: email.trim(), password };
      const invalid = registrationProblems(entered);
      if (hasProblems(invalid)) {
        problems.showFields(invalid);

        return;
      }

      problems.clear();
      const outcome = await emailAuth.register(entered);
      if (!outcome.ok) {
        problems.show(outcome.problem);
      }
    });

  return (
    <FormScreen title={t('auth.register.title')}>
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
        hint={t('auth.fields.passwordHint')}
        autoComplete="new-password"
        secureTextEntry
        textContentType="newPassword"
        onSubmitEditing={() => void submit()}
      />
      <FormMessage message={problems.message} />
      <PrimaryButton
        label={t('auth.register.submit')}
        disabled={submission.busy}
        onPress={() => void submit()}
      />
      <TextButton
        label={t('auth.register.hasAccount')}
        onPress={() => {
          router.replace('/sign-in');
        }}
      />
    </FormScreen>
  );
}
