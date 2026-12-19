import app from "./app.js";
import { env } from "./config/env.js";
import connectDB from "./config/db.js";
import { seedAdmin } from "./modules/auth/seedAdmin.js";

const startServer = async (): Promise<void> => {
  try {
    await connectDB();
    await seedAdmin();

    app.listen(env.PORT, () => {
      console.log(`Server running on port ${env.PORT}`);
    });
  } catch (error) {
    console.error("Application startup failed:", error);
    process.exit(1);
  }
};

startServer();
