export const FOREST_SHARING = Symbol('FOREST_SHARING');

export interface ForestSharing {
  sharesForestWithFollowers(userId: string): Promise<boolean>;
}
