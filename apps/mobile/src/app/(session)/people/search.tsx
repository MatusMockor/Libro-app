import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { PagedListView } from '../../../components/profile/paged-list-view';
import { ProfileRow } from '../../../components/profile/profile-row';
import { ProfileScreenFrame } from '../../../components/profile/profile-screen-frame';
import { SearchField } from '../../../components/profile/search-field';
import { StateMessage } from '../../../components/profile/state-message';
import { t } from '../../../i18n';
import type { PageCursor } from '../../../profile/paging';
import { PROFILE_QUERY_MAX_LENGTH } from '../../../profile/search-query';
import { useCurrentQuery } from '../../../profile/use-current-query';
import { usePagedList } from '../../../profile/use-paged-list';
import { useAppServices } from '../../../services/app-services-context';
import { colors } from '../../../theme/tokens';

export default function PeopleSearchScreen() {
  const [query, setQuery] = useState('');
  const current = useCurrentQuery(query);

  return (
    <ProfileScreenFrame title={t('profile.findPeople')}>
      <SearchField
        label={t('profile.search.field')}
        value={query}
        onChangeText={setQuery}
        maxLength={PROFILE_QUERY_MAX_LENGTH}
      />
      {current.status === 'idle' ? <StateMessage message={t('profile.search.hint')} /> : null}
      {current.status === 'typing' ? (
        <ActivityIndicator accessibilityLabel={t('common.loading')} color={colors.primary} />
      ) : null}
      {current.status === 'ready' ? (
        <SearchResults key={current.query} query={current.query} />
      ) : null}
    </ProfileScreenFrame>
  );
}

function SearchResults({ query }: { readonly query: string }) {
  const router = useRouter();
  const { profile } = useAppServices();
  const loader = useCallback(
    (cursor: PageCursor | undefined) => profile.profiles.search(query, cursor),
    [profile, query],
  );
  const list = usePagedList(loader, (summary) => summary.userId);

  return (
    <PagedListView
      list={list}
      emptyMessage={t('profile.search.empty')}
      failedMessage={t('profile.search.loadFailed')}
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
  );
}
