import { jest } from '@jest/globals';

export type DigestEncoding = 'hex' | 'base64' | 'base64url';

interface Hash {
  update(data: string, encoding: 'utf8'): Hash;
  digest(encoding: DigestEncoding): string;
}

interface NodeCrypto {
  readonly createHash: (algorithm: 'sha256') => Hash;
}

const { createHash } = jest.requireActual<NodeCrypto>('node:crypto');

export function sha256(data: string, encoding: DigestEncoding): Promise<string> {
  return Promise.resolve(createHash('sha256').update(data, 'utf8').digest(encoding));
}
