import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { jwt } from "better-auth/plugins";
import { mongoDb } from "./db.js";
import { env } from "./env.js";
import { UserProfile } from "../modules/users/userProfile.model.js";

export const auth = betterAuth({
  database: mongodbAdapter(mongoDb),
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins: [env.CLIENT_URL],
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
  plugins: [jwt()],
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
