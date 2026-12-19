
import { z } from "zod";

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
