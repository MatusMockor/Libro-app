import { describe, expect, it } from '@jest/globals';
import { nativeFilePart } from '../../src/profile/http-avatar-changes';

describe('native file part', () => {
  it('describes the picked photo the way React Native uploads a file', () => {
    expect(
      nativeFilePart({ uri: 'file:///photos/me.jpg', mimeType: 'image/jpeg', fileName: 'me.jpg' }),
    ).toEqual({ uri: 'file:///photos/me.jpg', name: 'me.jpg', type: 'image/jpeg' });
  });
});
