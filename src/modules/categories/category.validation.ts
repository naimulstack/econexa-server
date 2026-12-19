import { z } from "zod";

export const createCategorySchema = z.object({
  body: z.object({
    name: z
      .string()
      .trim()
      .min(2, "Category name must be at least 2 characters")
      .max(80, "Category name cannot exceed 80 characters"),
    description: z
      .string()
      .trim()
      .min(5, "Description must be at least 5 characters")
      .max(1000, "Description cannot exceed 1000 characters"),
    acceptedExamples: z.array(z.string().trim().min(1)).optional().default([]),
    pricePerKg: z
      .number()
      .min(0, "Price per kg cannot be negative"),
    imageUrl: z.string().trim().url("Please provide a valid image URL"),
    isActive: z.boolean().optional().default(true),
  }),
});

export const updateCategorySchema = z.object({
  params: z.object({
    id: z.string().trim().min(1, "Category ID is required"),
  }),
  body: z
    .object({
      name: z.string().trim().min(2).max(80).optional(),
      description: z.string().trim().min(5).max(1000).optional(),
      acceptedExamples: z.array(z.string().trim().min(1)).optional(),
      pricePerKg: z.number().min(0).optional(),
      imageUrl: z.string().trim().url("Please provide a valid image URL").optional(),
      isActive: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one field must be provided for update",
    }),
});

export const categoryIdParamSchema = z.object({
  params: z.object({
    id: z.string().trim().min(1, "Category ID is required"),
  }),
});
