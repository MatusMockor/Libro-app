export const BLOCK_LIST = Symbol('BLOCK_LIST');

export interface BlockList {
  blockedEitherWay(userId: string): Promise<string[]>;
}
