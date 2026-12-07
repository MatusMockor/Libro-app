import { useCallback, useEffect, useState } from 'react';
import type { ApiProblem } from '../api';
import type { Outcome } from '../auth/outcome';
import { useAppServices } from '../services/app-services-context';
import { useSubmission } from '../services/use-submission';
import type { ReadingServices } from './reading-services';
import { isStaleSession } from './reading-problems';
import type { SessionTransition } from './reading-sessions';
import type { BookSummary, PartToMark, ReadingSession, ReadingTree } from './reading-types';
import { useFeedback } from './use-feedback';

export interface LoadedSession {
  readonly kind: 'ready';
  readonly session: ReadingSession;
  readonly receivedAt: number;
  readonly book: BookSummary | undefined;
  readonly treeBefore: Outcome<ReadingTree> | undefined;
  readonly treeAfter: Outcome<ReadingTree> | undefined;
}

export type SessionView =
  | { readonly kind: 'loading' }
  | { readonly kind: 'failed'; readonly problem: ApiProblem }
  | LoadedSession;

export interface ReadingSessionScreen {
  readonly view: SessionView;
  readonly busy: boolean;
  readonly message: string | undefined;
  readonly retry: () => void;
  readonly transition: (transition: SessionTransition) => Promise<void>;
  readonly recordPage: (page: number) => Promise<boolean>;
  readonly markPart: (part: PartToMark) => Promise<boolean>;
  readonly finishBook: () => Promise<boolean>;
}

export function useReadingSession(sessionId: string): ReadingSessionScreen {
  const { reading } = useAppServices();
  const { sessions, trees, completion, clock } = reading;
  const [view, setView] = useState<SessionView>({ kind: 'loading' });
  const feedback = useFeedback();
  const submission = useSubmission();
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    void loadSession(reading, sessionId).then((loaded) => {
      if (current) {
        setView(loaded);
      }
    });

    return () => {
      current = false;
    };
  }, [reading, sessionId, loadAttempt]);

  const update = useCallback((change: (loaded: LoadedSession) => Partial<LoadedSession>) => {
    setView((current) => (current.kind === 'ready' ? { ...current, ...change(current) } : current));
  }, []);

  const receive = useCallback(
    async (session: ReadingSession) => {
      const receivedAt = clock.now();
      if (session.status !== 'ended') {
        update(() => ({ session, receivedAt }));

        return;
      }

      const treeAfter = await trees.treeOf(session.readingId);
      update(() => ({ session, receivedAt, treeAfter }));
    },
    [update, clock, trees],
  );

  const fail = useCallback(
    async (problem: ApiProblem) => {
      feedback.showProblem(problem);
      if (!isStaleSession(problem)) {
        return;
      }

      const fresh = await sessions.get(sessionId);
      if (fresh.ok) {
        await receive(fresh.value);
      }
    },
    [feedback, sessions, sessionId, receive],
  );

  const transition = useCallback(
    (next: SessionTransition) =>
      submission.run(async () => {
        feedback.clear();
        const outcome = await sessions.transition(sessionId, next);
        if (!outcome.ok) {
          await fail(outcome.problem);

          return;
        }

        await receive(outcome.value);
      }),
    [submission, feedback, sessions, sessionId, fail, receive],
  );

  const attempt = useCallback(
    async (action: () => Promise<boolean>) => {
      let succeeded = false;
      await submission.run(async () => {
        feedback.clear();
        succeeded = await action();
      });

      return succeeded;
    },
    [submission, feedback],
  );

  const recordPage = useCallback(
    (page: number) =>
      attempt(async () => {
        const outcome = await sessions.recordPage(sessionId, page);
        if (!outcome.ok) {
          await fail(outcome.problem);

          return false;
        }

        update(({ session }) => ({
          session: { ...session, checkpoints: [...session.checkpoints, outcome.value] },
        }));

        return true;
      }),
    [attempt, sessions, sessionId, fail, update],
  );

  const markPart = useCallback(
    (part: PartToMark) =>
      attempt(async () => {
        const outcome = await sessions.markPart(sessionId, part);
        if (!outcome.ok) {
          await fail(outcome.problem);

          return false;
        }

        update(({ session }) => ({
          session: { ...session, markedParts: [...session.markedParts, outcome.value] },
        }));

        return true;
      }),
    [attempt, sessions, sessionId, fail, update],
  );

  const finishBook = useCallback(
    () =>
      attempt(async () => {
        if (view.kind !== 'ready') {
          return false;
        }

        const outcome = await completion.finish(view.session.readingId);
        if (!outcome.ok) {
          feedback.showProblem(outcome.problem);

          return false;
        }

        return true;
      }),
    [attempt, view, completion, feedback],
  );

  const retry = useCallback(() => {
    setView({ kind: 'loading' });
    setLoadAttempt((attempt) => attempt + 1);
  }, []);

  return {
    view,
    busy: submission.busy,
    message: feedback.message,
    retry,
    transition,
    recordPage,
    markPart,
    finishBook,
  };
}

async function loadSession(reading: ReadingServices, sessionId: string): Promise<SessionView> {
  const outcome = await reading.sessions.get(sessionId);
  if (!outcome.ok) {
    return { kind: 'failed', problem: outcome.problem };
  }

  const session = outcome.value;
  const receivedAt = reading.clock.now();
  const [book, tree] = await Promise.all([
    reading.books.find(session.workId),
    reading.trees.treeOf(session.readingId),
  ]);
  const ended = session.status === 'ended';

  return {
    kind: 'ready',
    session,
    receivedAt,
    book: book.ok ? book.value : undefined,
    treeBefore: ended ? undefined : tree,
    treeAfter: ended ? tree : undefined,
  };
}
