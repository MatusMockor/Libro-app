import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';
import { PROBLEM_CONTENT_TYPE } from '../problem-details/problem-details.schema.js';

export const PROBLEM_SCHEMA_NAME = 'ProblemDetails';

export const PROBLEM_CONTENT = {
  [PROBLEM_CONTENT_TYPE]: { schema: { $ref: `#/components/schemas/${PROBLEM_SCHEMA_NAME}` } },
};

export interface ProblemResponse {
  readonly status: number;
  readonly description: string;
  readonly retryAfter?: boolean;
}

const RETRY_AFTER_HEADER = {
  'Retry-After': {
    description: 'Seconds to wait before trying again',
    schema: { type: 'integer' as const },
  },
};

export function ApiProblemResponses(...responses: readonly ProblemResponse[]): MethodDecorator {
  return applyDecorators(
    ...responses.map(({ status, description, retryAfter }) =>
      ApiResponse({
        status,
        description,
        content: PROBLEM_CONTENT,
        ...(retryAfter === true ? { headers: RETRY_AFTER_HEADER } : {}),
      }),
    ),
  );
}
