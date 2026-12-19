import { auth } from "../../config/auth.js";
import { env } from "../../config/env.js";
import { UserProfile } from "../users/userProfile.model.js";

export const seedAdmin = async (): Promise<void> => {
  const existingProfile = await UserProfile.findOne({
    email: env.ADMIN_SEED_EMAIL.toLowerCase(),
  });

  if (existingProfile) {
    if (existingProfile.role !== "ADMIN") {
      existingProfile.role = "ADMIN";
      existingProfile.isActive = true;
      await existingProfile.save();
    }
    return;
  }

  try {
    const result = await auth.api.signUpEmail({
      body: {
        name: "EcoNexa Admin",
        email: env.ADMIN_SEED_EMAIL,
        password: env.ADMIN_SEED_PASSWORD,
      },
    });

    if (result?.user?.id) {
      await UserProfile.findOneAndUpdate(
        { authUserId: result.user.id },
        {
          authUserId: result.user.id,
          name: result.user.name,
          email: result.user.email.toLowerCase(),
          role: "ADMIN",
          isActive: true,
        },
        { upsert: true, new: true },
      );
      console.log(`Admin account seeded: ${env.ADMIN_SEED_EMAIL}`);
    }
  } catch (error) {
    console.error("Admin seed skipped or failed:", error);
  }
};
