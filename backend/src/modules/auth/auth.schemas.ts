import { z } from 'zod';
import { e164 } from '../../lib/http.js';

const email = z.string().trim().toLowerCase().pipe(z.email('Invalid email address.').max(254));
const newPassword = z
  .string()
  .min(8, 'Password must be at least 8 characters.')
  .max(128, 'Password must be at most 128 characters.');
const name = z.string().trim().min(1, 'Required.').max(100, 'Must be at most 100 characters.');
const opaqueToken = z.string().min(1, 'Required.').max(512);

export const registerSchema = z
  .object({
    email,
    password: newPassword,
    firstName: name,
    lastName: name,
    // Admin cannot be registered (ADR 0003).
    role: z.enum(['tourist', 'guide'], 'Role must be "tourist" or "guide".'),
    /** Saved on the profile. Required for Tourists, optional for Guides (they add it before publishing). */
    phone: e164.optional(),
  })
  .superRefine((input, ctx) => {
    if (input.role === 'tourist' && !input.phone) {
      ctx.addIssue({ code: 'custom', path: ['phone'], message: 'Required.' });
    }
  });

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Required.').max(128),
});

export const refreshTokenSchema = z.object({ refreshToken: opaqueToken });

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z.object({ token: opaqueToken, newPassword });

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
