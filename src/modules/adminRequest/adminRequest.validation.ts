import { z } from "zod";
import { PAYMENT_STATUSES, REQUEST_STATUSES } from "../../types/enums.js";

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid MongoDB ObjectId");

export const rejectRequestSchema = z
  .object({
    rejectionReason: z
      .string()
      .trim()
      .min(3, "Rejection reason must be at least 3 characters")
      .max(500, "Rejection reason cannot exceed 500 characters"),
  })
  .strict();

export const verifyPaymentSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      paymentMethod: z
        .string()
        .trim()
        .min(2, "Payment method must be at least 2 characters")
        .max(50, "Payment method cannot exceed 50 characters")
        .optional(),
    })
    .strict()
    .optional()
    .default({}),
});

export const assignOperatorSchema = z
  .object({
    operatorId: objectIdSchema,
  })
  .strict();

export const requestParamsSchema = z.object({
  id: objectIdSchema,
});

export const requestQuerySchema = z.object({
  status: z.enum(["ALL", ...REQUEST_STATUSES]).optional(),
  paymentStatus: z.enum(["ALL", ...PAYMENT_STATUSES]).optional(),
  assignment: z.enum(["all", "assigned", "unassigned"]).optional(),
  operatorId: objectIdSchema.optional(),
  areaId: objectIdSchema.optional(),
  search: z.string().trim().max(100).optional(),
  sort: z.enum(["newest", "oldest", "preferredDate"]).default("newest"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

export type RequestQuery = z.infer<typeof requestQuerySchema>;
