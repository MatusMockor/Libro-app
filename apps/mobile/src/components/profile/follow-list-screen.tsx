import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { t } from '../../i18n';
import type { PageCursor } from '../../profile/paging';
import type { FollowList } from '../../profile/profile-services';
import { usePagedList } from '../../profile/use-paged-list';
import { useAppServices } from '../../services/app-services-context';
import { PagedListView } from './paged-list-view';
import { ProfileRow } from './profile-row';
import { ProfileScreenFrame } from './profile-screen-frame';

const TITLES = { followers: 'profile.followers', following: 'profile.following' } as const;

export function FollowListScreen({ list: kind }: { readonly list: FollowList }) {
  const router = useRouter();
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const { profile } = useAppServices();
  const loader = useCallback(
    (cursor: PageCursor | undefined) => profile.profiles.followList(userId, kind, cursor),
    [profile, userId, kind],
  );
  const list = usePagedList(loader, (summary) => summary.userId);

  return (
    <ProfileScreenFrame title={t(TITLES[kind])}>
      <PagedListView
        list={list}
        emptyMessage={t('profile.followList.empty')}
        failedMessage={t('profile.followList.loadFailed')}
        renderItem={(summary) => (
          <ProfileRow
            key={summary.userId}
            profile={summary}
            onPress={() => {
              router.push({ pathname: '/people/[userId]', params: { userId: summary.userId } });
            }}
          />
        )}
      />
    </ProfileScreenFrame>
  );
}
