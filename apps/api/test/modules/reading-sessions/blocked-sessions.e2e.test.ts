import { describe, expect } from 'vitest';
import type { ProblemDetails } from '../../../src/http/problem-details/problem-details.schema.js';
import type {
  LivePageResponse,
  ReadingGroupResponse,
} from '../../../src/modules/reading-sessions/http/live-session.response.js';
import {
  groupRoute,
  joinRoute,
  LIVE_ROUTE,
  test,
  type GroupReader,
} from './reading-groups.fixture.js';

async function blocks(blocker: GroupReader, blocked: GroupReader): Promise<void> {
  const response = await blocker.put(`/v1/profiles/${blocked.id}/block`);
  expect(response.status, 'block').toBe(204);
}

async function groupSeenBy(reader: GroupReader, sessionId: string): Promise<ReadingGroupResponse> {
  const response = await reader.get(groupRoute(sessionId));
  expect(response.status).toBe(200);

  return response.body as ReadingGroupResponse;
}

describe('reading sessions of users in a block relation', () => {
  test('leave a blocked group member out of the group view and the live count', async ({
    newGroupReader,
    newWork,
  }) => {
    const viewer = await newGroupReader();
    const host = await newGroupReader();
    const blocked = await newGroupReader();
    await viewer.follows(host);
    await blocked.follows(host);
    const hosted = await host.startReading(await newWork());
    const joinedByBlocked = await blocked.joined(hosted.id);
    await blocks(viewer, blocked);

    const liveResponse = await viewer.get(LIVE_ROUTE);
    const asViewer = await groupSeenBy(viewer, hosted.id);
    const joinedByViewer = await viewer.joined(hosted.id);
    const asViewerMember = await groupSeenBy(viewer, joinedByViewer.id);
    const asBlocked = await groupSeenBy(blocked, joinedByBlocked.id);

    expect((liveResponse.body as LivePageResponse).items).toMatchObject([
      { sessionId: hosted.id, participantCount: 0 },
    ]);
    expect(asViewer.participants).toEqual([]);
    expect(asViewerMember.participants.map(({ sessionId }) => sessionId)).toEqual([
      joinedByViewer.id,
    ]);
    expect(asBlocked.participants.map(({ sessionId }) => sessionId)).toEqual([joinedByBlocked.id]);
  });

  test('answer 404 reading_session_not_found when joining their session or their group', async ({
    newGroupReader,
    newWork,
  }) => {
    const viewer = await newGroupReader();
    const blockedHost = await newGroupReader();
    const participant = await newGroupReader();
    await viewer.follows(blockedHost, participant);
    await participant.follows(blockedHost);
    await participant.shareLiveSessions('followers');
    const hosted = await blockedHost.startReading(await newWork());
    const joined = await participant.joined(hosted.id);
    await blocks(blockedHost, viewer);

    const responses = [
      await viewer.post(joinRoute(hosted.id)),
      await viewer.post(joinRoute(joined.id)),
      await viewer.get(groupRoute(hosted.id)),
    ];

    expect(responses.map(({ status }) => status)).toEqual([404, 404, 404]);
    expect(responses.map(({ body }) => (body as ProblemDetails).code)).toEqual(
      Array(3).fill('reading_session_not_found'),
    );
  });
});
