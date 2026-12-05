import { z } from 'zod';

/** Longest single message, in characters. Keeps one request (and its cost) small. */
export const MAX_MESSAGE_CHARS = 2000;
/** The client sends the conversation so far; older turns beyond this are dropped by the client. */
export const MAX_MESSAGES = 30;

const chatMessage = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(MAX_MESSAGE_CHARS),
});

/**
 * The assistant is stateless: the client keeps the conversation and sends all of it each time
 * (spec 0004). The last message must be the Tourist's.
 */
export const chatSchema = z.object({
  messages: z
    .array(chatMessage)
    .min(1)
    .max(MAX_MESSAGES)
    .refine((m) => m.at(-1)?.role === 'user', { message: 'The last message must be from the user.' }),
  /** The City the app is showing, so "what can I do tonight?" needs no city name. */
  cityId: z.uuid().optional(),
  /** The device's position, if the user allowed it: the assistant then knows the nearest City. */
  location: z
    .object({ latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180) })
    .optional(),
});
export type ChatInput = z.infer<typeof chatSchema>;
