export type Responder = (request: Request) => Response | Promise<Response>;

export const API_URL = 'http://api.test';

export class FakeApi {
  readonly requests: Request[] = [];
  private readonly routes = new Map<string, Responder[]>();

  on(method: string, url: string, ...responders: Responder[]): this {
    this.routes.set(routeKey(method, url), responders);

    return this;
  }

  readonly fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const request = new Request(input, init);
    this.requests.push(request);
    const responders = this.routes.get(routeKey(request.method, request.url));
    const responder = responders?.length === 1 ? responders[0] : responders?.shift();
    if (responder === undefined) {
      return nativeResponseOf(problem(404, 'not_found'));
    }

    return nativeResponseOf(await responder(request));
  };

  requestsTo(method: string, url: string): Request[] {
    return this.requests.filter(
      (request) => routeKey(request.method, request.url) === routeKey(method, url),
    );
  }

  paths(): string[] {
    return this.requests.map((request) => `${request.method} ${new URL(request.url).pathname}`);
  }
}

export function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export function noContent(status = 204): Response {
  return new Response(null, { status });
}

export function problem(
  status: number,
  code: string,
  extra: Record<string, unknown> = {},
): Response {
  return new Response(
    JSON.stringify({ type: 'about:blank', title: code, status, detail: code, code, ...extra }),
    { status, headers: { 'Content-Type': 'application/problem+json' } },
  );
}

export function networkFailure(): Promise<Response> {
  return Promise.reject(new TypeError('Network request failed'));
}

export interface IssuedTokens {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly expiresIn?: number;
}

export function issuedSession(tokens: IssuedTokens): Response {
  return json(200, {
    user: { id: '0b7e7f5c-4a8e-4c43-9a51-2f1c0f3f4a10', email: 'reader@example.com' },
    accessToken: tokens.accessToken,
    tokenType: 'Bearer',
    expiresIn: tokens.expiresIn ?? 900,
    refreshToken: tokens.refreshToken,
    refreshTokenExpiresIn: 2_592_000,
  });
}

export function bearerOf(request: Request | undefined): string | null | undefined {
  return request?.headers.get('Authorization');
}

export async function bodyOf(request: Request | undefined): Promise<unknown> {
  return request?.clone().json();
}

function routeKey(method: string, url: string): string {
  const parsed = new URL(url, API_URL);

  return `${method.toUpperCase()} ${parsed.origin}${parsed.pathname}`;
}

interface FormFields {
  get(name: string): unknown;
}

export async function formFieldOf(request: Request | undefined, name: string): Promise<unknown> {
  const form = (await request?.clone().formData()) as FormFields | undefined;

  return form?.get(name);
}

export class HeldResponse {
  private resolve: (response: Response) => void = () => undefined;
  readonly answer: Promise<Response> = new Promise((resolve) => {
    this.resolve = resolve;
  });

  readonly respond: Responder = () => this.answer;

  release(response: Response): Promise<Response> {
    this.resolve(response);

    return this.answer;
  }
}

type ResponseMethod = (this: Response, ...args: unknown[]) => unknown;

function nativeResponseOf(response: Response): Response {
  return new Proxy(response, {
    getPrototypeOf: () => Object.prototype,
    get: (target, key) => {
      const value: unknown = Reflect.get(target, key, target);
      if (typeof value !== 'function') {
        return value;
      }

      return (value as ResponseMethod).bind(target);
    },
  });
}
