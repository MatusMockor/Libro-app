export const MAX_WANT_TO_READ = 500;

export type WantToReadOutcome = 'added' | 'already_added' | 'limit_reached';

export interface WantToReadInsert {
  readonly inserted: boolean;
  readonly existed: boolean;
}

export function decideWantToRead({ inserted, existed }: WantToReadInsert): WantToReadOutcome {
  if (inserted) {
    return 'added';
  }

  return existed ? 'already_added' : 'limit_reached';
}

export interface WantedBook {
  readonly workId: string;
  readonly addedAt: Date;
}
