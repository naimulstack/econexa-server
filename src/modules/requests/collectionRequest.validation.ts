import { z } from "zod";

export const createCollectionRequestSchema = z.object({
  body: z
    .object({
      items: z
        .array(
          z.object({
            categoryId: z
              .string()
              .trim()
              .min(1, "Category ID is required"),
            estimatedWeightKg: z
              .number({
                error: "Estimated weight must be a number",
              })
              .min(0.1, "Estimated weight must be at least 0.1 kg")
              .max(10000, "Estimated weight is too large"),
            description: z
              .string()
              .trim()
              .max(500, "Item description cannot exceed 500 characters")
              .optional(),
            wasteImageUrl: z
              .string()
              .trim()
              .max(2_000_000, "Waste image is too large")
              .optional(),
          }),
        )
        .min(1, "At least one waste category item is required")
        .max(50, "Too many waste category items"),

      areaId: z.string().trim().min(1, "Pickup area is required"),

      pickupAddress: z
        .string()
        .trim()
        .min(5, "Pickup address must be at least 5 characters")
        .max(300, "Pickup address cannot exceed 300 characters"),

      preferredDate: z
        .string()
        .trim()
        .datetime("Preferred date must be a valid ISO date"),

      preferredTimeSlot: z
        .string()
        .trim()
        .min(2, "Preferred time slot is required")
        .max(50, "Preferred time slot cannot exceed 50 characters"),

      instructions: z
        .string()
        .trim()
        .max(500, "Instructions cannot exceed 500 characters")
        .optional(),
    })
    .strict(),
});

export const collectionRequestIdSchema = z.object({
  params: z.object({
    id: z.string().trim().min(1, "Request ID is required"),
  }),
});

export const cancelCollectionRequestSchema = z.object({
  params: z.object({
    id: z.string().trim().min(1, "Request ID is required"),
  }),
  body: z
    .object({
      cancellationReason: z
        .string()
        .trim()
        .max(500, "Cancellation reason cannot exceed 500 characters")
        .optional(),
    })
    .strict()
    .optional()
    .default({}),
});
