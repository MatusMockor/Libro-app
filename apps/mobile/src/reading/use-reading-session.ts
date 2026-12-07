import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { ApiProblem } from '../api';
import { succeeded } from '../auth/outcome';
import { useAppServices } from '../services/app-services-context';
import { useSubmission } from '../services/use-submission';
import { isStaleSession } from './reading-problems';
import type { SessionTransition } from './reading-sessions';
import type { BookSummary, PartToMark, ReadingSession, ReadingTree } from './reading-types';
import { ABSENT_TREE, LOADING_TREE, type TreeSlot } from './tree-slot';
import { useFeedback } from './use-feedback';

export type BookSlot =
  | { readonly kind: 'loading' }
  | { readonly kind: 'known'; readonly book: BookSummary }
  | { readonly kind: 'unknown' };

export type TreeMoment = 'treeBefore' | 'treeAfter';

export type GrowthBaseline = 'none' | 'known' | 'unavailable';

export interface LoadedSession {
  readonly kind: 'ready';
  readonly session: ReadingSession;
  readonly receivedAt: number;
  readonly book: BookSlot;
  readonly treeBefore: TreeSlot;
  readonly treeAfter: TreeSlot;
  readonly growthBaseline: GrowthBaseline;
  readonly refreshProblem: ApiProblem | undefined;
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
  readonly refresh: () => Promise<void>;
  readonly retryTree: (moment: TreeMoment) => void;
  readonly transition: (transition: SessionTransition) => Promise<void>;
  readonly recordPage: (page: number) => Promise<boolean>;
  readonly markPart: (part: PartToMark) => Promise<boolean>;
  readonly finishBook: () => Promise<boolean>;
}

export function useReadingSession(sessionId: string): ReadingSessionScreen {
  const { reading } = useAppServices();
  const { sessions, trees, books, completion, clock } = reading;
  const [view, setView] = useState<SessionView>({ kind: 'loading' });
  const feedback = useFeedback();
  const submission = useSubmission();
  const [loadAttempt, setLoadAttempt] = useState(0);
  const latestTree = useRef<Record<TreeMoment, number>>({ treeBefore: 0, treeAfter: 0 });
  const baseline = useRef<ReadingTree | undefined>(undefined);
  const written = useRef(0);
  const latestRead = useRef(0);
  const latestSession = useRef<ReadingSession | undefined>(undefined);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
    };
  }, []);

  const update = useCallback((change: (current: LoadedSession) => Partial<LoadedSession>) => {
    if (!mounted.current) {
      return;
    }

    setView((current) => (current.kind === 'ready' ? { ...current, ...change(current) } : current));
  }, []);

  const loadTree = useCallback(
    async (moment: TreeMoment, readingId: string) => {
      latestTree.current[moment] += 1;
      const request = latestTree.current[moment];
      update(() => slotChange(moment, LOADING_TREE));
      const tree = await trees.treeOf(readingId);
      if (request !== latestTree.current[moment]) {
        return;
      }

      if (moment === 'treeBefore') {
        baseline.current = tree.ok ? tree.value : undefined;
      }
      update(() => slotChange(moment, { kind: 'loaded', tree }));
    },
    [trees, update],
  );

  useEffect(() => {
    let current = true;
    void sessions.get(sessionId).then((outcome) => {
      if (!current) {
        return;
      }

      if (!outcome.ok) {
        setView({ kind: 'failed', problem: outcome.problem });

        return;
      }

      const session = outcome.value;
      baseline.current = undefined;
      const ready: LoadedSession = {
        kind: 'ready',
        session,
        receivedAt: clock.now(),
        book: { kind: 'loading' },
        treeBefore: ABSENT_TREE,
        treeAfter: ABSENT_TREE,
        growthBaseline: 'none',
        refreshProblem: undefined,
      };
      latestSession.current = session;
      setView(ready);
      void books.find(session.workId).then((book) => {
        if (current) {
          update(() => ({
            book: book.ok ? { kind: 'known', book: book.value } : { kind: 'unknown' },
          }));
        }
      });
      void loadTree(session.status === 'ended' ? 'treeAfter' : 'treeBefore', session.readingId);
    });

    return () => {
      current = false;
    };
  }, [sessions, books, clock, sessionId, loadAttempt, update, loadTree]);

  const receive = useCallback(
    (session: ReadingSession, endedFrom?: ReadingTree) => {
      const endedNow = session.status === 'ended' && latestSession.current?.status !== 'ended';
      latestSession.current = session;
      update(() => ({ session, receivedAt: clock.now(), refreshProblem: undefined }));
      if (!endedNow) {
        return;
      }

      latestTree.current.treeBefore += 1;
      update(() => baselineChange(endedFrom));
      void loadTree('treeAfter', session.readingId);
    },
    [update, clock, loadTree],
  );

  const refresh = useCallback(async () => {
    if (latestSession.current === undefined) {
      return;
    }

    latestRead.current += 1;
    const read = latestRead.current;
    const writtenBefore = written.current;
    const fresh = await sessions.get(sessionId);
    if (read !== latestRead.current || writtenBefore !== written.current) {
      return;
    }

    if (!fresh.ok) {
      update(() => ({ refreshProblem: fresh.problem }));

      return;
    }

    receive(fresh.value);
  }, [sessions, sessionId, update, receive]);

  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;

        return;
      }

      void refresh();
    }, [refresh]),
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void refresh();
      }
    });

    return () => {
      subscription.remove();
    };
  }, [refresh]);

  const fail = useCallback(
    async (problem: ApiProblem) => {
      feedback.showProblem(problem);
      if (isStaleSession(problem)) {
        await refresh();
      }
    },
    [feedback, refresh],
  );

  const transition = useCallback(
    (next: SessionTransition) =>
      submission.run(async () => {
        feedback.clear();
        const endedFrom = baseline.current;
        const outcome = await sessions.transition(sessionId, next);
        if (!outcome.ok) {
          await fail(outcome.problem);

          return;
        }

        written.current += 1;
        receive(outcome.value, endedFrom);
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

        written.current += 1;
        update(({ session }) => ({
          session: { ...session, checkpoints: withItem(session.checkpoints, outcome.value) },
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

        written.current += 1;
        update(({ session }) => ({
          session: { ...session, markedParts: withItem(session.markedParts, outcome.value) },
        }));

        return true;
      }),
    [attempt, sessions, sessionId, fail, update],
  );

  const finishBook = useCallback(
    () =>
      attempt(async () => {
        const readingId = latestSession.current?.readingId;
        if (readingId === undefined) {
          return false;
        }

        const outcome = await completion.finish(readingId);
        if (!outcome.ok) {
          feedback.showProblem(outcome.problem);

          return false;
        }

        return true;
      }),
    [attempt, completion, feedback],
  );

  const retry = useCallback(() => {
    latestSession.current = undefined;
    setView({ kind: 'loading' });
    setLoadAttempt((count) => count + 1);
  }, []);

  const retryTree = useCallback(
    (moment: TreeMoment) => {
      const readingId = latestSession.current?.readingId;
      if (readingId !== undefined) {
        void loadTree(moment, readingId);
      }
    },
    [loadTree],
  );

  return {
    view,
    busy: submission.busy,
    message: feedback.message,
    retry,
    refresh: () => submission.run(refresh),
    retryTree,
    transition,
    recordPage,
    markPart,
    finishBook,
  };
}

function baselineChange(endedFrom: ReadingTree | undefined): Partial<LoadedSession> {
  if (endedFrom === undefined) {
    return { treeBefore: ABSENT_TREE, growthBaseline: 'unavailable' };
  }

  return { treeBefore: { kind: 'loaded', tree: succeeded(endedFrom) }, growthBaseline: 'known' };
}

function withItem<T extends { readonly id: string }>(items: T[], item: T): T[] {
  if (items.some((existing) => existing.id === item.id)) {
    return items;
  }

  return [...items, item];
}

function slotChange(moment: TreeMoment, slot: TreeSlot): Partial<LoadedSession> {
  return moment === 'treeBefore' ? { treeBefore: slot } : { treeAfter: slot };
}
