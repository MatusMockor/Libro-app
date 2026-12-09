import type { SessionsPurge } from '../modules/auth/index.js';
import type { CommandResult } from './command-result.js';

export async function purgeEndedSessions(sessions: SessionsPurge): Promise<CommandResult> {
  const { expired, revoked } = await sessions.purgeEnded();

  return {
    exitCode: 0,
    message: `Deleted ${String(expired)} expired and ${String(revoked)} long revoked sessions with their refresh tokens`,
  };
}
