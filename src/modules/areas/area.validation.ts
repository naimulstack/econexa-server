import { z } from "zod";

export const createAreaSchema = z.object({
  body: z.object({
    name: z
      .string()
      .trim()
      .min(2, "Area name must be at least 2 characters")
      .max(100, "Area name cannot exceed 100 characters"),
    city: z
      .string()
      .trim()
      .min(2, "City is required")
      .max(100, "City cannot exceed 100 characters"),
    description: z
      .string()
      .trim()
      .max(500, "Description cannot exceed 500 characters")
      .optional(),
    isActive: z.boolean().optional().default(true),
  }),
});

export const updateAreaSchema = z.object({
  params: z.object({
    id: z.string().trim().min(1, "Area ID is required"),
  }),
  body: z
    .object({
      name: z.string().trim().min(2).max(100).optional(),
      city: z.string().trim().min(2).max(100).optional(),
      description: z.string().trim().max(500).optional(),
      isActive: z.boolean().optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one field must be provided for update",
    }),
});

export const areaIdParamSchema = z.object({
  params: z.object({
    id: z.string().trim().min(1, "Area ID is required"),
  }),
});
