import { z } from 'zod';

export const addCardSchema = z.object({
  number: z.string().trim().min(12).max(23),
  expMonth: z.number().int().min(1).max(12),
  expYear: z.number().int().min(2000).max(2100),
  cvc: z.string().trim().min(3).max(4),
});
export type AddCardInput = z.infer<typeof addCardSchema>;
