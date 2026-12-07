export interface BoundAccessToken {
  readonly accessToken: string;
  readonly generation: number;
}

export interface SessionCredentials {
  currentGeneration(): number;
  isCurrent(generation: number): boolean;
  accessToken(): Promise<BoundAccessToken | undefined>;
  renew(rejected: BoundAccessToken): Promise<BoundAccessToken | undefined>;
}
