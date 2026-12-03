import { describe, expect } from 'vitest';
import {
  codeOf,
  congratulationRoute,
  storedCongratulations,
  storedInsights,
  test,
  type Member,
} from './encouragements.fixture.js';

async function blocks(blocker: Member, blocked: Member): Promise<void> {
  const response = await blocker.put(`/v1/profiles/${blocked.id}/block`);
  expect(response.status, 'block').toBe(204);
}

describe('encouraging a reader in a block relation', () => {
  test('answers 404 reading_not_found for an insight and a congratulation, whoever blocked', async ({
    dataSource,
    newMember,
  }) => {
    const reader = await newMember();
    const blocker = await newMember();
    const blocked = await newMember();
    await blocker.follows(reader);
    await blocked.follows(reader);
    const open = await reader.openReading();
    const finished = await reader.finishedReading();
    await blocks(blocker, reader);
    await blocks(reader, blocked);

    const responses = [
      await blocker.postInsight(open.id, { text: 'Drz sa' }),
      await blocker.put(congratulationRoute(finished.id)),
      await blocked.postInsight(open.id, { text: 'Drz sa' }),
      await blocked.put(congratulationRoute(finished.id)),
    ];

    expect(responses.map(({ status }) => status)).toEqual([404, 404, 404, 404]);
    expect(responses.map(({ body }) => codeOf(body))).toEqual(Array(4).fill('reading_not_found'));
    expect(await storedInsights(dataSource)).toEqual([]);
    expect(await storedCongratulations(dataSource)).toEqual([]);
  });
});
