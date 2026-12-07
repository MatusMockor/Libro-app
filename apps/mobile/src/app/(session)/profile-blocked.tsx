import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { FormMessage } from '../../components/form-message';
import { PagedListView } from '../../components/profile/paged-list-view';
import { ProfileRow } from '../../components/profile/profile-row';
import { ProfileScreenFrame } from '../../components/profile/profile-screen-frame';
import { SmallButton } from '../../components/profile/small-button';
import { t } from '../../i18n';
import type { PageCursor } from '../../profile/paging';
import { profileMessageOf } from '../../profile/profile-problem-messages';
import type { ProfileSummary } from '../../profile/profile-types';
import { fill } from '../../profile/text-format';
import { usePagedList } from '../../profile/use-paged-list';
import { useAppServices } from '../../services/app-services-context';

export default function BlockedProfilesScreen() {
  const router = useRouter();
  const { profile } = useAppServices();
  const [message, setMessage] = useState<string | undefined>(undefined);
  const loader = useCallback(
    (cursor: PageCursor | undefined) => profile.social.blocked(cursor),
    [profile],
  );
  const list = usePagedList(loader);

  const unblock = async (summary: ProfileSummary) => {
    setMessage(undefined);
    const outcome = await profile.social.unblock(summary.userId);
    if (!outcome.ok) {
      const key = profileMessageOf(outcome.problem);
      setMessage(key === undefined ? undefined : t(key));

      return;
    }

    list.update((items) => items.filter((item) => item.userId !== summary.userId));
  };

  return (
    <ProfileScreenFrame title={t('profile.blocked.title')}>
      <FormMessage message={message} />
      <PagedListView
        list={list}
        emptyMessage={t('profile.blocked.empty')}
        failedMessage={t('profile.blocked.loadFailed')}
        renderItem={(summary) => (
          <ProfileRow
            key={summary.userId}
            profile={summary}
            onPress={() => {
              router.push({ pathname: '/people/[userId]', params: { userId: summary.userId } });
            }}
            action={
              <SmallButton
                label={t('profile.unblock')}
                accessibilityLabel={fill('profile.blocked.unblockPerson', {
                  name: summary.displayName ?? summary.handle,
                })}
                onPress={() => void unblock(summary)}
              />
            }
          />
        )}
      />
    </ProfileScreenFrame>
  );
}
