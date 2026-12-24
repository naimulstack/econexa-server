import "dotenv/config";

const getEnv = (key: string): string => {
  const value = process.env[key];

  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }

  return value;
};

console.log("Gemini Key Loaded:", Boolean(process.env.GEMINI_API_KEY));

console.log("Gemini Model:", process.env.GEMINI_AI_MODEL);

export const env = {
  PORT: Number(process.env.PORT ?? 5000),
  NODE_ENV: process.env.NODE_ENV ?? "development",
  DATABASE_URL: getEnv("DATABASE_URL"),
  CLIENT_URL: process.env.CLIENT_URL ?? "http://localhost:3000",
  BETTER_AUTH_SECRET:
    process.env.BETTER_AUTH_SECRET ??
    "econexa-dev-better-auth-secret-change-in-production-32chars",
  BETTER_AUTH_URL: process.env.BETTER_AUTH_URL ?? "http://localhost:5000",
  SERVER_URL:
    process.env.SERVER_URL ??
    process.env.BETTER_AUTH_URL ??
    "http://localhost:5000",
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID ?? "",
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET ?? "",
  ADMIN_SEED_EMAIL: process.env.ADMIN_SEED_EMAIL ?? "admin@econexa.com",
  ADMIN_SEED_PASSWORD: process.env.ADMIN_SEED_PASSWORD ?? "Admin@123456",
  CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME ?? "",
  CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY ?? "",
  CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET ?? "",
  SSLCOMMERZ_STORE_ID: process.env.SSLCOMMERZ_STORE_ID ?? "",
  SSLCOMMERZ_STORE_PASSWORD: process.env.SSLCOMMERZ_STORE_PASSWORD ?? "",
  SSLCOMMERZ_IS_SANDBOX:
    (process.env.SSLCOMMERZ_IS_SANDBOX ?? "true").toLowerCase() !== "false",
  // Optional override used by tests/proxies. Leave empty for official endpoints.
  SSLCOMMERZ_BASE_URL: process.env.SSLCOMMERZ_BASE_URL ?? "",
  GEMINI_API_KEY: process.env.GEMINI_API_KEY ?? "",
  GEMINI_AI_MODEL: process.env.GEMINI_AI_MODEL ?? "",
  // Gmail SMTP (used to send password-reset OTP emails). All optional —
  // when unset, OTPs are only logged to the server console (dev fallback).
  SMTP_HOST: process.env.SMTP_HOST ?? "",
  SMTP_PORT: Number(process.env.SMTP_PORT ?? 587),
  SMTP_USER: process.env.SMTP_USER ?? "",
  SMTP_PASS: process.env.SMTP_PASS ?? "",
};
