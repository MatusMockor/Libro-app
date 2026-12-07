import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import type { ClubEvent } from '../../club-events/club-events';
import type { Page } from '../../home/page';
import { useReloadOn } from '../../home/use-reload-on';
import { useRemote, type Remote } from '../../home/use-remote';
import { t } from '../../i18n';
import { useAppServices } from '../../services/app-services-context';
import { EventCard } from './event-card';
import { Section } from './section';
import { EmptyState, RemoteView } from './state-views';

interface EventAnnouncementSectionProps {
  readonly refreshTrigger: number;
}

export function EventAnnouncementSection({ refreshTrigger }: EventAnnouncementSectionProps) {
  const router = useRouter();
  const { home } = useAppServices();
  const load = useCallback(() => home.clubEvents.list('upcoming', undefined, 1), [home]);
  const remote = useRemote(load);
  useReloadOn(refreshTrigger, remote.reload);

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
