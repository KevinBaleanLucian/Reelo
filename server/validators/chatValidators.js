import { z } from 'zod';

const id = z.coerce.number().int().positive().max(2147483647);

export const usernameParams = z.object({
  username: z.string().trim().min(1).max(50),
});

export const conversationParams = z.object({ id });

export const messageParams = z.object({ id });

export const messagesQuery = z.object({
  before: id.optional(),
});

export const sendMessageSchema = z.object({
  body: z.string().trim().min(1, 'Message can’t be empty').max(2000, 'Message must be at most 2000 characters'),
});

export const markReadSchema = z.object({
  messageId: id,
});