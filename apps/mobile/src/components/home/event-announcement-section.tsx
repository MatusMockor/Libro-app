import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import type { ClubEvent } from '../../club-events/club-events';
import type { Page } from '../../data/paging';
import { useRefreshMember, type RefreshGroup } from '../../home/refresh-group';
import { useRemote, type Remote } from '../../data/use-remote';
import { t } from '../../i18n';
import { useAppServices } from '../../services/app-services-context';
import { EventCard } from './event-card';
import { Section } from './section';
import { EmptyState, RemoteView } from './state-views';

interface EventAnnouncementSectionProps {
  readonly refreshGroup: RefreshGroup;
}

export function EventAnnouncementSection({ refreshGroup }: EventAnnouncementSectionProps) {
  const router = useRouter();
  const { home } = useAppServices();
  const load = useCallback(() => home.clubEvents.list('upcoming', undefined, 1), [home]);
  const remote = useRemote(load);
  useRefreshMember(refreshGroup, remote.reload);

  return (
    <Section
      title={t('events.sectionTitle')}
      action={{
        label: t('events.all'),
        onPress: () => {
          router.push('/club-events');
        },
      }}
    >
      <Announcement remote={remote} />
    </Section>
  );
}

interface AnnouncementProps {
  readonly remote: Remote<Page<ClubEvent, number>>;
}

function Announcement({ remote }: AnnouncementProps) {
  return (
    <RemoteView remote={remote}>
      {(page) => {
        const next = page.items[0];
        if (next === undefined) {
          return <EmptyState message={t('events.noneUpcoming')} />;
        }

        return <EventCard event={next} />;
      }}
    </RemoteView>
  );
}
