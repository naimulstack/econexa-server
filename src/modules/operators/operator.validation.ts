import { z } from "zod";

const areaIdSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid area ID");

export const createOperatorSchema = z.object({
  body: z
    .object({
      name: z
        .string()
        .trim()
        .min(2, "Name must be at least 2 characters")
        .max(100),
      email: z.string().trim().email("Valid email is required").toLowerCase(),
      phone: z.string().trim().min(6, "Phone number is required").max(20),
      password: z
        .string()
        .min(8, "Temporary password must be at least 8 characters")
        .max(100),
      assignedAreaId: areaIdSchema.optional(),
    })
    .strict(),
});

export const updateOperatorSchema = z.object({
  params: z.object({
    id: z.string().trim().min(1, "Operator ID is required"),
  }),
  body: z
    .object({
      name: z.string().trim().min(2).max(100).optional(),
      phone: z.string().trim().min(6).max(20).optional(),
      isActive: z.boolean().optional(),
      assignedAreaId: areaIdSchema.nullable().optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one field is required to update",
    }),
});

export const operatorIdParamSchema = z.object({
  params: z.object({
    id: z.string().trim().min(1, "Operator ID is required"),
  }),
});
