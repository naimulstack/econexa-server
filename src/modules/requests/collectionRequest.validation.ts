
import { z } from "zod";
import { REQUEST_STATUSES } from "../../types/enums.js";

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid MongoDB ObjectId");

const requestItemSchema = z.object({
  categoryId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid category ID"),
  estimatedWeightKg: z.number().positive().max(10000),
  description: z.string().trim().max(500).optional(),
  wasteImageUrl: z.string().url().optional(),
});

export const createCollectionRequestSchema = z.object({
  body: z.object({
    items: z.array(requestItemSchema).min(1, "Select at least one category"),

    areaId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid area ID"),

    pickupAddress: z.string().trim().min(5).max(300),

    preferredDate: z.coerce.date(),

    preferredTimeSlot: z.enum([
      "MORNING",
      "AFTERNOON",
      "EVENING",
    ]),

    instructions: z.string().trim().max(500).optional(),
  }).strict().superRefine((data, ctx) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (data.preferredDate < today) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["preferredDate"],
        message: "Pickup date cannot be in the past",
      });
    }

    const categoryIds = data.items.map((item) => item.categoryId);

    if (new Set(categoryIds).size !== categoryIds.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["items"],
        message: "Duplicate categories are not allowed",
      });
    }
  }),
});

export const collectionRequestIdSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid request ID"),
  }),
});

export const cancelCollectionRequestSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid request ID"),
  }),
  body: z.object({
    cancellationReason: z.string().trim().min(3).max(500),
  }).strict(),
});

export const myAssignedRequestsQuerySchema = z.object({
  query: z.object({
    search: z.string().trim().max(100).optional(),
    status: z.enum(["ALL", ...REQUEST_STATUSES]).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    sort: z.enum(["newest", "oldest", "preferredDate"]).default("newest"),
  }),
});

export const myAssignedRequestIdSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
});
