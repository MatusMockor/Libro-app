import type { ApiProblem } from '../api';
import { t } from '../i18n';
import { useAppServices } from '../services/app-services-context';
import { useSubmission } from '../services/use-submission';
import { OutlineButton } from './outline-button';

interface GoogleSignInButtonProps {
  readonly onProblem: (problem: ApiProblem) => void;
}

export function GoogleSignInButton({ onProblem }: GoogleSignInButtonProps) {
  const { googleAuth } = useAppServices();
  const submission = useSubmission();
  if (!googleAuth.isAvailable()) {
    return null;
  }

  return (
    <OutlineButton
      label={t('auth.google.continue')}
      disabled={submission.busy}
      onPress={() => {
        void submission.run(async () => {
          const outcome = await googleAuth.signIn();
          if (!outcome.ok) {
            onProblem(outcome.problem);
          }
        });
      }}
    />
  );
}
