import { z } from 'zod';
import { PASSWORD_RESET_TOKEN_PATTERN } from '../domain/password-reset-token.js';
import { emailSchema, newPasswordSchema } from './credentials.request.js';

export const passwordResetRequestSchema = z
  .object({ email: emailSchema })
  .meta({ id: 'PasswordResetRequest' });

export const passwordResetConfirmationSchema = z
  .object({
    token: z
      .string()
      .regex(PASSWORD_RESET_TOKEN_PATTERN, {
        error: 'Must be a password reset token issued by this api',
      })
      .meta({ description: 'The token from the password reset link' }),
    password: newPasswordSchema,
  })
  .meta({ id: 'PasswordResetConfirmation' });

export type PasswordResetRequest = z.infer<typeof passwordResetRequestSchema>;
export type PasswordResetConfirmation = z.infer<typeof passwordResetConfirmationSchema>;
