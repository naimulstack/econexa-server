import { z } from "zod";

export const createChatSchema = z.object({
  body: z.object({
    message: z
      .string()
      .trim()
      .min(1, "Chat message is required")
      .max(1000, "Chat message cannot exceed 1000 characters"),
  }),
});
