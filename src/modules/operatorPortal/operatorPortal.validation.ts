import { z } from "zod";

export const schedulePickupSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid request ID"),
  }),
  body: z.object({
    confirmedPickupDate: z.coerce.date(),
    confirmedTimeSlot: z.string().trim().min(2, "Time slot is required").max(80),
  }),
});

export const collectWasteSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid request ID"),
  }),
  body: z.object({
    items: z
      .array(
        z.object({
          categoryId: z
            .string()
            .regex(/^[0-9a-fA-F]{24}$/, "Invalid category ID"),
          actualWeightKg: z.number().min(0, "Actual weight cannot be negative"),
        }),
      )
      .min(1, "At least one item weight is required"),
    collectionProofImages: z.array(z.string().url()).optional().default([]),
    collectionNotes: z.string().trim().max(1000).optional(),
  }),
});

export const saveRecyclingSchema = z.object({
  params: z.object({
    requestId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid request ID"),
  }),
  body: z.object({
    categoryId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid category ID"),
    recyclableWeightKg: z.number().min(0, "Recyclable weight cannot be negative"),
    nonRecyclableWeightKg: z
      .number()
      .min(0, "Non-recyclable weight cannot be negative"),
    centerId: z
      .string()
      .regex(/^[0-9a-fA-F]{24}$/, "Invalid recycling center ID")
      .nullable()
      .optional(),
    notes: z.string().trim().max(1000).optional(),
  }),
});

export const requestIdParamSchema = z.object({
  params: z.object({
    id: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid request ID"),
  }),
});

export const recyclingRequestIdParamSchema = z.object({
  params: z.object({
    requestId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid request ID"),
  }),
});
