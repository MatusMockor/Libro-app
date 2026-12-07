import type { IssuedSession } from './auth-api';
import type { Outcome } from './outcome';

export interface SignInAttempt {
  complete(session: IssuedSession): Promise<Outcome<void>>;
}

export interface SignInAttempts {
  begin(): SignInAttempt;
}

export interface SessionEnding {
  end(): Promise<Outcome<void>>;
}

export interface SessionGenerations {
  currentGeneration(): number;
  isCurrent(generation: number): boolean;
  endIfCurrent(generation: number): Promise<Outcome<void>>;
}
