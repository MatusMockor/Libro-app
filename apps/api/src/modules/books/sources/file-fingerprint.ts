import { createHash } from 'node:crypto';
import { open } from 'node:fs/promises';

const HEAD_BYTES = 64 * 1024;

export async function fileFingerprint(path: string): Promise<string> {
  const file = await open(path, 'r');
  try {
    const { size } = await file.stat();
    const head = Buffer.alloc(Math.min(size, HEAD_BYTES));
    const { bytesRead } = await file.read(head, 0, head.length, 0);
    const digest = createHash('sha256').update(head.subarray(0, bytesRead)).digest('hex');

    return `${String(size)}:${digest}`;
  } finally {
    await file.close();
  }
}
