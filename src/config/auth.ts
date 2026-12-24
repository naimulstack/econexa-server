import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { emailOTP, jwt } from "better-auth/plugins";
import { mongoDb } from "./db.js";
import { env } from "./env.js";
import { UserProfile } from "../modules/users/userProfile.model.js";
import { sendOtpEmail } from "../utils/sendOtpEmail.js";

// Cross-site setups (e.g. client on econexa-client.vercel.app and server on
// econexa-server.vercel.app — vercel.app is a public suffix, so these are
// different sites) need SameSite=None cookies, otherwise the browser never
// sends the session cookie on /api/auth/token and login fails with
// "Session established, but failed to obtain JWT token".
// On plain http (local dev) SameSite=None would be rejected by browsers,
// so we only enable it for https base URLs.
const useCrossSiteCookies = env.BETTER_AUTH_URL.startsWith("https://");

export const auth = betterAuth({
  database: mongodbAdapter(mongoDb),
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins: [env.CLIENT_URL],
  ...(useCrossSiteCookies
    ? {
        advanced: {
          defaultCookieAttributes: {
            sameSite: "None" as const,
            secure: true,
          },
        },
      }
    : {}),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
  },
  ...(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
    ? {
        socialProviders: {
          google: {
            clientId: env.GOOGLE_CLIENT_ID,
            clientSecret: env.GOOGLE_CLIENT_SECRET,
          },
        },
      }
    : {}),
  user: {
    additionalFields: {
      phone: {
        type: "string",
        required: false,
        input: true,
      },
    },
  },
  plugins: [
    jwt(),
    // Email OTP powers the forgot-password flow (request → verify → reset)
    // on the client's /forgot-password page.
    emailOTP({
      sendVerificationOTP: async ({ email, otp, type }) => {
        await sendOtpEmail({ email, otp, type });
      },
    }),
  ],
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          const existing = await UserProfile.findOne({ authUserId: user.id });
          if (!existing) {
            await UserProfile.create({
              authUserId: user.id,
              name: user.name,
              email: user.email,
              phone: (user as { phone?: string }).phone,
              role: "CUSTOMER",
              avatarUrl: user.image ?? undefined,
              isActive: true,
            });
          }
        },
      },
    },
  },
});
