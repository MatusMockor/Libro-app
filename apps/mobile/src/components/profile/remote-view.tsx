import type { ReactNode } from 'react';
import { t } from '../../i18n';
import type { Remote } from '../../profile/use-remote';
import { LoadingScreen } from '../loading-screen';
import { StateMessage } from './state-message';

interface RemoteViewProps<T> {
  readonly remote: Remote<T>;
  readonly failedMessage: string;
  readonly notFoundMessage?: string;
  readonly children: (value: T) => ReactNode;
}

const NOT_FOUND = 404;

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
    remote.state.problem.status === NOT_FOUND &&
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
