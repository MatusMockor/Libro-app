import { useCallback, useEffect, useRef, useState } from 'react';
import type { ApiProblem } from '../api';
import { useFocusVisit } from '../navigation/use-focus-visit';
import { useAppServices } from '../services/app-services-context';
import type { BookCandidate, CatalogueBook } from './book-candidates';
import { candidatesAreOff } from './candidate-problems';

export type CandidateList =
  | { readonly status: 'idle' }
  | { readonly status: 'loading' }
  | { readonly status: 'loaded'; readonly items: readonly BookCandidate[] }
  | { readonly status: 'off' }
  | { readonly status: 'failed'; readonly problem: ApiProblem };

export interface CandidatePick {
  readonly isbn13: string | undefined;
  readonly problem: ApiProblem | undefined;
}

export interface BookCandidatesControl {
  readonly list: CandidateList;
  readonly pick: CandidatePick;
  readonly adopted: (candidate: BookCandidate) => CatalogueBook | undefined;
  readonly load: () => void;
  readonly choose: (candidate: BookCandidate) => void;
}

const NO_PICK: CandidatePick = { isbn13: undefined, problem: undefined };

export function useBookCandidates(
  query: string,
  onPick: (book: CatalogueBook) => void,
): BookCandidatesControl {
  const { bookCandidates } = useAppServices();
  const beginVisit = useFocusVisit();
  const [list, setList] = useState<CandidateList>({ status: 'idle' });
  const [pick, setPick] = useState<CandidatePick>(NO_PICK);
  const [adoptedBooks, setAdoptedBooks] = useState<ReadonlyMap<string, CatalogueBook>>(new Map());
  const active = useRef(true);
  const loading = useRef(false);
  const choosing = useRef(false);

  useEffect(() => {
    active.current = true;

    return () => {
      active.current = false;
    };
  }, []);

  const load = useCallback(() => {
    if (loading.current) {
      return;
    }

    loading.current = true;
    setList({ status: 'loading' });
    void bookCandidates.search(query).then((outcome) => {
      loading.current = false;
      if (!active.current) {
        return;
      }

      if (outcome.ok) {
        setList({ status: 'loaded', items: outcome.value });
        return;
      }

      setList(
        candidatesAreOff(outcome.problem)
          ? { status: 'off' }
          : { status: 'failed', problem: outcome.problem },
      );
    });
  }, [bookCandidates, query]);

  const choose = useCallback(
    (candidate: BookCandidate) => {
      const known = adoptedBooks.get(candidate.isbn13);
      if (known !== undefined) {
        onPick(known);
        return;
      }

      if (choosing.current) {
        return;
      }

      choosing.current = true;
      const stillHere = beginVisit();
      setPick({ isbn13: candidate.isbn13, problem: undefined });
      void bookCandidates.adopt(candidate).then((outcome) => {
        choosing.current = false;
        if (!active.current) {
          return;
        }

        if (!outcome.ok) {
          setPick({ isbn13: undefined, problem: outcome.problem });
          return;
        }

        setPick(NO_PICK);
        setAdoptedBooks((current) => new Map(current).set(candidate.isbn13, outcome.value));
        if (!stillHere()) {
          return;
        }

        onPick(outcome.value);
      });
    },
    [adoptedBooks, beginVisit, bookCandidates, onPick],
  );

  const adopted = useCallback(
    (candidate: BookCandidate) => adoptedBooks.get(candidate.isbn13),
    [adoptedBooks],
  );

  return { list, pick, adopted, load, choose };
}
