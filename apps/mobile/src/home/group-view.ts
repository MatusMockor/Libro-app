import type { ApiProblem } from '../api';
import type { Outcome } from '../auth/outcome';
import type { LiveReading, ReadingGroup } from './live-reading';
import { mapOutcome } from '../data/map-outcome';

export type GroupRole = 'host' | 'participant' | 'outsider' | 'unknown';

export interface GroupView {
  readonly group: ReadingGroup;
  readonly mySessionId: string | undefined;
  readonly role: GroupRole;
  readonly roleProblem: ApiProblem | undefined;
}

export async function loadGroupView(
  liveReading: LiveReading,
  sessionId: string,
): Promise<Outcome<GroupView>> {
  const [group, current] = await Promise.all([liveReading.group(sessionId), liveReading.current()]);
  if (!current.ok) {
    return mapOutcome(group, (value) => ({
      group: value,
      mySessionId: undefined,
      role: 'unknown',
      roleProblem: current.problem,
    }));
  }

  const mySessionId = current.value?.id;

  return mapOutcome(group, (value) => ({
    group: value,
    mySessionId,
    role: roleOf(value, mySessionId),
    roleProblem: undefined,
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
