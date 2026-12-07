import type { OpenAPIObject } from '@nestjs/swagger';

type Schema = Record<string, unknown>;

const NULL_ONLY: Schema = { nullable: true, enum: [null] };

export function withExplicitNulls(document: OpenAPIObject): OpenAPIObject {
  return normalise(document) as OpenAPIObject;
}

function normalise(node: unknown): unknown {
  if (Array.isArray(node)) {
    return node.map(normalise);
  }
  if (!isSchema(node)) {
    return node;
  }

  const normalised = Object.fromEntries(
    Object.entries(node).map(([key, value]) => [key, normalise(value)]),
  );

  return admittingNull(normalised);
}

function admittingNull(schema: Schema): Schema {
  if (schema.nullable !== true) {
    return schema;
  }

  const values: unknown = schema.enum;
  if (Array.isArray(values)) {
    return values.includes(null) ? schema : { ...schema, enum: [...(values as unknown[]), null] };
  }

  const members: unknown = schema.allOf;
  if (schema.type !== undefined || !Array.isArray(members) || members.length !== 1) {
    return schema;
  }

  return { ...without(schema, ['nullable', 'allOf']), anyOf: [members[0], NULL_ONLY] };
}

function without(schema: Schema, keys: readonly string[]): Schema {
  return Object.fromEntries(Object.entries(schema).filter(([key]) => !keys.includes(key)));
}

function isSchema(value: unknown): value is Schema {
  return typeof value === 'object' && value !== null;
}
