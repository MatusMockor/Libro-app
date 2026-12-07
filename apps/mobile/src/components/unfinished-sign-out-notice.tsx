import { useState } from 'react';
import { t } from '../i18n';
import { useAppServices, useSignOutUnfinished } from '../services/app-services-context';
import { useSubmission } from '../services/use-submission';
import { FormMessage } from './form-message';
import { OutlineButton } from './outline-button';

export function UnfinishedSignOutNotice() {
  const { session } = useAppServices();
  const unfinished = useSignOutUnfinished();
  const submission = useSubmission();
  const [retryFailed, setRetryFailed] = useState(false);
  if (!unfinished) {
    return null;
  }

  return (
    <>
      <FormMessage message={t(retryFailed ? 'signOut.retryFailed' : 'signOut.unfinished')} />
      <OutlineButton
        label={t('signOut.retry')}
        disabled={submission.busy}
        onPress={() => {
          void submission.run(async () => {
            const outcome = await session.retrySignOut();
            setRetryFailed(!outcome.ok);
          });
        }}
      />
    </>
  );
}
