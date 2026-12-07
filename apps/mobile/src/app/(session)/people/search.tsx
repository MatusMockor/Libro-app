import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { PagedListView } from '../../../components/profile/paged-list-view';
import { ProfileRow } from '../../../components/profile/profile-row';
import { ProfileScreenFrame } from '../../../components/profile/profile-screen-frame';
import { SearchField } from '../../../components/profile/search-field';
import { StateMessage } from '../../../components/profile/state-message';
import { t } from '../../../i18n';
import type { PageCursor } from '../../../profile/paging';
import { PROFILE_QUERY_MAX_LENGTH, searchableQuery } from '../../../profile/search-query';
import { useDebouncedValue } from '../../../profile/use-debounced-value';
import { usePagedList } from '../../../profile/use-paged-list';
import { useAppServices } from '../../../services/app-services-context';

export default function PeopleSearchScreen() {
  const [query, setQuery] = useState('');
  const searched = searchableQuery(useDebouncedValue(query));

  return (
    <ProfileScreenFrame title={t('profile.findPeople')}>
      <SearchField
        label={t('profile.search.field')}
        value={query}
        onChangeText={setQuery}
        maxLength={PROFILE_QUERY_MAX_LENGTH}
      />
      {searched === undefined ? (
        <StateMessage message={t('profile.search.hint')} />
      ) : (
        <SearchResults key={searched} query={searched} />
      )}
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
  const list = usePagedList(loader);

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
