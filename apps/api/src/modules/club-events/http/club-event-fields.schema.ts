import { z } from 'zod';
import { codePointLength, normaliseClubEventText } from '../domain/club-event-text.js';

export const uuidSchema = z.uuid().overwrite((id) => id.toLowerCase());

export const MIN_LATITUDE = -90;

export const MAX_LATITUDE = 90;

export const MIN_LONGITUDE = -180;

export const MAX_LONGITUDE = 180;

export function clubEventTextSchema(minLength: number, maxLength: number, description: string) {
  return z
    .string()
    .overwrite(normaliseClubEventText)
    .check((context) => {
      const length = codePointLength(context.value);
      if (length < minLength) {
        context.issues.push({
          code: 'too_small',
          origin: 'string',
          minimum: minLength,
          inclusive: true,
          input: context.value,
          message: `Too small: expected string to have >=${String(minLength)} characters`,
        });
      }

      if (length > maxLength) {
        context.issues.push({
          code: 'too_big',
          origin: 'string',
          maximum: maxLength,
          inclusive: true,
          input: context.value,
          message: `Too big: expected string to have <=${String(maxLength)} characters`,
        });
      }
    })
    .meta({ description, maxLength });
}

const SUB_MILLISECOND_FRACTION = /\.\d{4,}/;

export const timeSchema = z.iso
  .datetime({ offset: true })
  .refine((time) => !SUB_MILLISECOND_FRACTION.test(time), {
    error: 'At most millisecond precision',
  });

export const futureTimeSchema = timeSchema
  .refine((time) => Date.parse(time) > Date.now(), { error: 'Must be in the future' })
  .meta({ description: 'ISO date and time with an offset, in the future' });

export const latitudeSchema = z.number().min(MIN_LATITUDE).max(MAX_LATITUDE);

export const longitudeSchema = z.number().min(MIN_LONGITUDE).max(MAX_LONGITUDE);

export function bothOrNeither(first: unknown, second: unknown): boolean {
  return (first === undefined) === (second === undefined) && (first === null) === (second === null);
}

export function toNullableDate(time: string | null | undefined): Date | null {
  return time ? new Date(time) : null;
}
