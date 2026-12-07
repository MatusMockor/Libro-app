import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { currentPasswordProblem } from '../../auth/credential-rules';
import type { Outcome } from '../../auth/outcome';
import { FormMessage } from '../../components/form-message';
import { FormScreen } from '../../components/form-screen';
import { OutlineButton } from '../../components/outline-button';
import { PrimaryButton } from '../../components/primary-button';
import { TextButton } from '../../components/text-button';
import { TextField } from '../../components/text-field';
import { t } from '../../i18n';
import { useAppServices } from '../../services/app-services-context';
import { useFormProblems } from '../../services/use-form-problems';
import { useSubmission } from '../../services/use-submission';
import { colors, typography } from '../../theme/tokens';

export default function DeleteAccountScreen() {
  const router = useRouter();
  const { accountRemoval } = useAppServices();
  const problems = useFormProblems();
  const submission = useSubmission();
  const [password, setPassword] = useState('');

  const confirm = (deletion: () => Promise<Outcome<void>>) =>
    submission.run(async () => {
      problems.clear();
      const outcome = await deletion();
      if (!outcome.ok) {
        problems.show(outcome.problem);
      }
    });

  const confirmWithPassword = () => {
    const invalid = currentPasswordProblem(password);
    if (invalid !== undefined) {
      problems.showFields({ password: invalid });

      return;
    }

    void confirm(() => accountRemoval.confirmWithPassword(password));
  };

  return (
    <FormScreen title={t('deleteAccount.title')} intro={t('deleteAccount.warning')}>
      <TextField
        label={t('auth.fields.password')}
        value={password}
        onChangeText={setPassword}
        error={problems.fields.password}
        hint={t('deleteAccount.passwordPrompt')}
        autoComplete="current-password"
        secureTextEntry
        textContentType="password"
      />
      <FormMessage message={problems.message} />
      <PrimaryButton
        label={t('deleteAccount.confirmWithPassword')}
        disabled={submission.busy}
        onPress={confirmWithPassword}
      />
      {accountRemoval.canConfirmWithGoogle() ? (
        <>
          <Text style={styles.separator}>{t('deleteAccount.or')}</Text>
          <OutlineButton
            label={t('deleteAccount.confirmWithGoogle')}
            disabled={submission.busy}
            onPress={() => void confirm(() => accountRemoval.confirmWithGoogle())}
          />
        </>
      ) : null}
      <TextButton
        label={t('common.back')}
        onPress={() => {
          router.back();
        }}
      />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  separator: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
