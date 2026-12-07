export interface SessionTokens {
  readonly accessToken: string;
  readonly refreshToken: string;
}

export interface TokenStore {
  read(): Promise<SessionTokens | undefined>;
  save(tokens: SessionTokens): Promise<void>;
  clear(): Promise<void>;
}
