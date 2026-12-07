import { succeeded, type Outcome } from '../auth/outcome';
import { READING_SESSION_ALREADY_OPEN, type ReadingSessions } from './reading-sessions';
import type { ReadingSession } from './reading-types';

export async function startOrResume(
  sessions: ReadingSessions,
  workId: string,
): Promise<Outcome<ReadingSession>> {
  const started = await sessions.start(workId);
  if (started.ok || started.problem.code !== READING_SESSION_ALREADY_OPEN) {
    return started;
  }

  const current = await sessions.current();
  if (!current.ok) {
    return current;
  }

  if (current.value === undefined) {
    return started;
  }

  return succeeded(current.value);
}
