import { z } from 'zod';
import { REPORT_REASONS, REPORT_TARGET_TYPES, REPORT_TEXT_MAX_LENGTH } from '../domain/report.js';
import { codePointLength, normaliseReportText } from '../domain/report-text.js';

const reportTextSchema = z
  .string()
  .overwrite(normaliseReportText)
  .check((context) => {
    if (codePointLength(context.value) <= REPORT_TEXT_MAX_LENGTH) {
      return;
    }

    context.issues.push({
      code: 'too_big',
      origin: 'string',
      maximum: REPORT_TEXT_MAX_LENGTH,
      inclusive: true,
      input: context.value,
      message: `Too big: expected string to have <=${String(REPORT_TEXT_MAX_LENGTH)} characters`,
    });
  })
  .meta({
    description: `At most ${String(REPORT_TEXT_MAX_LENGTH)} characters (Unicode code points) after trimming; blank, null or left out means no text`,
    maxLength: REPORT_TEXT_MAX_LENGTH,
  });

export const createReportSchema = z
  .object({
    targetType: z.enum(REPORT_TARGET_TYPES).meta({ description: 'What is reported' }),
    targetId: z
      .uuid()
      .overwrite((id) => id.toLowerCase())
      .meta({
        description: 'The post id, the user id, the reading id of the review or the insight id',
      }),
    reason: z.enum(REPORT_REASONS),
    text: reportTextSchema.nullable().optional(),
  })
  .meta({ id: 'CreateReport' });

export type CreateReportRequest = z.infer<typeof createReportSchema>;
