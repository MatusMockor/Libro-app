import type { Outcome } from '../auth/outcome';
import type { LiveReading, ReadingGroup } from './live-reading';
import { mapOutcome } from './page';

export type GroupRole = 'host' | 'participant' | 'outsider';

export interface GroupView {
  readonly group: ReadingGroup;
  readonly mySessionId: string | undefined;
  readonly role: GroupRole;
}

export async function loadGroupView(
  liveReading: LiveReading,
  sessionId: string,
): Promise<Outcome<GroupView>> {
  const [group, current] = await Promise.all([liveReading.group(sessionId), liveReading.current()]);
  const mySessionId = current.ok ? current.value?.id : undefined;

  return mapOutcome(group, (value) => ({
    group: value,
    mySessionId,
    role: roleOf(value, mySessionId),
  }));
}

function roleOf(group: ReadingGroup, mySessionId: string | undefined): GroupRole {
  if (mySessionId === undefined) {
    return 'outsider';
  }

  if (group.host?.sessionId === mySessionId) {
    return 'host';
  }

  if (group.participants.some((member) => member.sessionId === mySessionId)) {
    return 'participant';
  }

  return 'outsider';
}
