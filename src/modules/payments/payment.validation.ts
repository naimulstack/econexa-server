import { z } from "zod";

const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid request ID");

export const initiatePaymentSchema = z.object({
  body: z
    .object({
      requestId: objectIdSchema,
    })
    .strict(),
});

export const paymentRequestParamSchema = z.object({
  params: z.object({
    requestId: objectIdSchema,
  }),
});
