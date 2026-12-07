export const APP_UPDATE_REQUIRED = 'app_update_required';
export const UNEXPECTED_RESPONSE = 'unexpected_response';
export const NETWORK_UNAVAILABLE = 'network_unavailable';
export const SESSION_CHANGED = 'session_changed';

export const PROBLEM_MEDIA_TYPE = 'application/problem+json';

export interface ApiProblemFieldError {
  readonly path: string;
  readonly message: string;
  readonly code: string;
}

export interface ApiProblem {
  readonly status: number;
  readonly code: string;
  readonly title: string | undefined;
  readonly detail: string | undefined;
  readonly errors: readonly ApiProblemFieldError[];
}

export function toApiProblem(
  status: number,
  contentType: string | null,
  body: unknown,
): ApiProblem {
  if (!isProblemMediaType(contentType) || !isRecord(body)) {
    return { status, code: UNEXPECTED_RESPONSE, title: undefined, detail: undefined, errors: [] };
  }

  return {
    status,
    code: stringOf(body.code) ?? UNEXPECTED_RESPONSE,
    title: stringOf(body.title),
    detail: stringOf(body.detail),
    errors: Array.isArray(body.errors) ? body.errors.flatMap(toFieldError) : [],
  };
}

export function networkProblem(): ApiProblem {
  return { status: 0, code: NETWORK_UNAVAILABLE, title: undefined, detail: undefined, errors: [] };
}

export function isAppUpdateRequired(problem: ApiProblem): boolean {
  return problem.status === 426 && problem.code === APP_UPDATE_REQUIRED;
}

export function isProblemMediaType(contentType: string | null): boolean {
  const mediaType = contentType?.split(';')[0]?.trim().toLowerCase();

  return mediaType === PROBLEM_MEDIA_TYPE;
}

function toFieldError(value: unknown): ApiProblemFieldError[] {
  if (!isRecord(value)) {
    return [];
  }

  const path = stringOf(value.path);
  const message = stringOf(value.message);
  const code = stringOf(value.code);
  if (path === undefined || message === undefined || code === undefined) {
    return [];
  }

  return [{ path, message, code }];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stringOf(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}
