
import { z } from "zod";

const optionalText = (max: number) =>
  z.string().trim().max(max).optional();

export const updateProfileSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(2).max(100).optional(),

      phone: z.string().trim().min(6).max(20).optional(),

      dateOfBirth: z
        .union([
          z.string().datetime(),
          z.literal(""),
        ])
        .optional(),

      gender: z
        .enum(["MALE", "FEMALE", "OTHER"])
        .optional()
        .or(z.literal("")),

      division: optionalText(100),
      district: optionalText(100),
      city: optionalText(100),
      streetAddress: optionalText(300),
      postalCode: optionalText(20),
      about: optionalText(500),

      avatarUrl: z
        .union([z.string().url(), z.literal("")])
        .optional(),
    })
    .strict()
    .refine(
      (data) => Object.keys(data).length > 0,
      { message: "At least one profile field is required" },
    ),
});

export const updateUserRoleSchema = z.object({
  params: z.object({
    id: z.string().trim().min(1, "User profile ID is required"),
  }),
  body: z.object({
    role: z.enum(["CUSTOMER", "OPERATOR", "ADMIN"], {
      message: "Role must be CUSTOMER, OPERATOR, or ADMIN",
    }),
  }),
});
