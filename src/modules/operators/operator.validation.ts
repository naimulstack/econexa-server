import { z } from "zod";

export const createOperatorSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
    email: z.string().trim().email("Valid email is required").toLowerCase(),
    phone: z.string().trim().min(6, "Phone number is required").max(20),
    password: z
      .string()
      .min(8, "Temporary password must be at least 8 characters")
      .max(100),
  }),
});
