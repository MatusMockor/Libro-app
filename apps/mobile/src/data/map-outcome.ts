import { succeeded, type Outcome } from '../auth/outcome';

export function mapOutcome<T, R>(outcome: Outcome<T>, map: (value: T) => R): Outcome<R> {
  if (!outcome.ok) {
    return outcome;
  }

  return succeeded(map(outcome.value));
}
