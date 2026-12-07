export interface AccessTokenSource {
  current(): Promise<string | undefined>;
}
