import type { ReactNode } from 'react';
import { t } from '../../i18n';
import { isNotFound } from '../../profile/not-found';
import type { Remote } from '../../profile/use-remote';
import { LoadingScreen } from '../loading-screen';
import { StateMessage } from './state-message';

interface RemoteViewProps<T> {
  readonly remote: Remote<T>;
  readonly failedMessage: string;
  readonly notFoundMessage?: string;
  readonly children: (value: T) => ReactNode;
}

export function RemoteView<T>({
  remote,
  failedMessage,
  notFoundMessage,
  children,
}: RemoteViewProps<T>) {
  if (remote.state.status === 'loading') {
    return <LoadingScreen />;
  }

  if (
    remote.state.status === 'failed' &&
    isNotFound(remote.state.problem) &&
    notFoundMessage !== undefined
  ) {
    return <StateMessage message={notFoundMessage} />;
  }

  if (remote.state.status === 'failed') {
    return (
      <StateMessage
        message={failedMessage}
        actionLabel={t('profile.retry')}
        onAction={() => void remote.reload()}
      />
    );
  }

  return children(remote.state.value);
}
