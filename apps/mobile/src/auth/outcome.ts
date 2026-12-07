import { networkProblem, problemOf, type ApiProblem } from '../api';

export type Outcome<T> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly problem: ApiProblem };

export function succeeded<T>(value: T): Outcome<T> {
  return { ok: true, value };
}

export function failed<T>(problem: ApiProblem): Outcome<T> {
  return { ok: false, problem };
}

interface ApiResult<T> {
  readonly data?: T;
  readonly error?: unknown;
  readonly response: Response;
}

export async function settle<T>(request: () => Promise<ApiResult<T>>): Promise<Outcome<T>> {
  const result = await send(request);
  if (result === undefined) {
    return failed(networkProblem());
  }

  if (!result.response.ok) {
    return failed(problemOf(result));
  }

  return succeeded(result.data as T);
}

async function send<T>(request: () => Promise<ApiResult<T>>): Promise<ApiResult<T> | undefined> {
  try {
    return await request();
  } catch {
    return undefined;
  }
}

export function clientProblem(code: string): ApiProblem {
  return { status: 0, code, title: undefined, detail: undefined, errors: [] };
}
