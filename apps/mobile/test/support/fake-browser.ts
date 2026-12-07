export interface OpenedAuthSession {
  readonly url: URL;
  readonly redirectUri: string;
}

export type BrowserAnswer = 'approve' | 'cancel';

export class FakeBrowser {
  readonly opened: OpenedAuthSession[] = [];
  answer: BrowserAnswer = 'approve';
  readonly code = 'google-authorization-code';

  openAuthSession(url: string, redirectUri: string): Promise<{ type: string; url?: string }> {
    const authorization = new URL(url);
    this.opened.push({ url: authorization, redirectUri });
    if (this.answer === 'cancel') {
      return Promise.resolve({ type: 'cancel' });
    }

    const state = authorization.searchParams.get('state') ?? '';

    return Promise.resolve({
      type: 'success',
      url: `${redirectUri}?code=${this.code}&state=${encodeURIComponent(state)}`,
    });
  }

  reset(): void {
    this.opened.length = 0;
    this.answer = 'approve';
  }
}
