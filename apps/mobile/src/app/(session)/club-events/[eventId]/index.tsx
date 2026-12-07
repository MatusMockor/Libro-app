import { useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { DetailFrame } from '../../../../components/home/detail-frame';
import { EventDetails } from '../../../../components/home/event-details';
import { RemoteView } from '../../../../components/home/state-views';
import { CLUB_EVENT_NOT_FOUND } from '../../../../data/not-found';
import { useRemote } from '../../../../data/use-remote';
import { t } from '../../../../i18n';
import { useAppServices } from '../../../../services/app-services-context';

export default function ClubEventScreen() {
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const { home } = useAppServices();
  const load = useCallback(() => home.clubEvents.find(eventId), [home, eventId]);
  const remote = useRemote(load, { notFound: CLUB_EVENT_NOT_FOUND });
  const title =
    remote.state.status === 'loaded' ? remote.state.value.title : t('events.detailTitle');

  return (
    <DetailFrame title={title} fallback="/club-events">
      <RemoteView remote={remote}>
        {(event) => <EventDetails event={event} onChanged={remote.reload} />}
      </RemoteView>
    </DetailFrame>
  );
}
