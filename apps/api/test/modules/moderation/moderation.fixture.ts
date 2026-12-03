import type { Agent, Test } from 'supertest';
import type { DataSource } from 'typeorm';
import type { SeederFactoryManager } from 'typeorm-extension';
import { expect } from 'vitest';
import type { InsightFactoryMeta } from '../../../src/modules/encouragements/factories/insight.factory.js';
import { InsightEntity } from '../../../src/modules/encouragements/persistence/insight.entity.js';
import type { PostFactoryMeta } from '../../../src/modules/feed/factories/post.factory.js';
import { PostEntity } from '../../../src/modules/feed/persistence/post.entity.js';
import type { ProfileFactoryMeta } from '../../../src/modules/profiles/factories/profile.factory.js';
import { ProfileEntity } from '../../../src/modules/profiles/persistence/profile.entity.js';
import type { ReviewFactoryMeta } from '../../../src/modules/reviews/factories/review.factory.js';
import { ReviewEntity } from '../../../src/modules/reviews/persistence/review.entity.js';
import { integrationTest } from '../../support/integration-test.js';
import type { SignIn } from '../../support/sign-in.js';

export const REPORTS_ROUTE = '/v1/reports';

export interface Member {
  readonly id: string;
  get(path: string): Test;
  report(body: object): Test;
  reported(body: object): Promise<void>;
  follows(...members: readonly { readonly id: string }[]): Promise<void>;
  blocks(member: { readonly id: string }): Promise<void>;
}

export type NewMember = (profile?: ProfileFactoryMeta) => Promise<Member>;

export interface Content {
  post(authorId: string): Promise<string>;
  review(userId: string): Promise<string>;
  insight(meta: Required<Pick<InsightFactoryMeta, 'readerId' | 'authorId'>>): Promise<string>;
}

export interface StoredReport {
  readonly reporterId: string;
  readonly targetType: string;
  readonly targetId: string;
  readonly targetUserId: string;
  readonly reason: string;
  readonly text: string | null;
  readonly resolved: boolean;
}

function memberOf(http: Agent, id: string, authorization: string): Member {
  const member: Member = {
    id,
    get: (path) => http.get(path).set('Authorization', authorization),
    report: (body) => http.post(REPORTS_ROUTE).set('Authorization', authorization).send(body),
    reported: async (body) => {
      const response = await member.report(body);
      expect(response.status, JSON.stringify(response.body)).toBe(204);
    },
    follows: async (...members) => {
      for (const followee of members) {
        const response = await http
          .put(`/v1/profiles/${followee.id}/follow`)
          .set('Authorization', authorization);
        expect(response.status, 'follow').toBe(204);
      }
    },
    blocks: async (blocked) => {
      const response = await http
        .put(`/v1/profiles/${blocked.id}/block`)
        .set('Authorization', authorization);
      expect(response.status, 'block').toBe(204);
    },
  };

  return member;
}

function newMemberWith(http: Agent, factories: SeederFactoryManager, signIn: SignIn): NewMember {
  return async (profile = {}) => {
    const { id, authorization } = await signIn();
    await factories
      .get<ProfileEntity, ProfileFactoryMeta>(ProfileEntity)
      .setMeta({ ...profile, userId: id })
      .save();

    return memberOf(http, id, authorization);
  };
}

function contentOf(factories: SeederFactoryManager): Content {
  return {
    post: async (authorId) =>
      (await factories.get<PostEntity, PostFactoryMeta>(PostEntity).setMeta({ authorId }).save())
        .id,
    review: async (userId) =>
      (
        await factories
          .get<ReviewEntity, ReviewFactoryMeta>(ReviewEntity)
          .setMeta({ userId })
          .save()
      ).readingId,
    insight: async (meta) =>
      (await factories.get<InsightEntity, InsightFactoryMeta>(InsightEntity).setMeta(meta).save())
        .id,
  };
}

export function storedReports(dataSource: DataSource): Promise<StoredReport[]> {
  return dataSource.query<StoredReport[]>(
    `SELECT reporter_id AS "reporterId",
            target_type AS "targetType",
            target_id AS "targetId",
            target_user_id AS "targetUserId",
            reason,
            text,
            resolved_at IS NOT NULL AS resolved
     FROM moderation.reports
     ORDER BY created_at, id`,
  );
}

export const test = integrationTest()
  .extend('newMember', ({ http, factories, signIn }) => newMemberWith(http, factories, signIn))
  .extend('newMemberWithoutProfile', ({ http, signIn }) => async (): Promise<Member> => {
    const { id, authorization } = await signIn();

    return memberOf(http, id, authorization);
  })
  .extend('reporter', ({ newMember }) => newMember())
  .extend('content', ({ factories }) => contentOf(factories));
