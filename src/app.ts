import express from "express";
import cors from "cors";
import { toNodeHandler } from "better-auth/node";

import { auth } from "./config/auth.js";
import { env } from "./config/env.js";
import router from "./routes/index.js";
import globalErrorHandler from "./middlewares/globalErrorHandler.js";

const app = express();

// CORS middleware
app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  }),
);

// Better Auth routes (must be mounted before express.json)
app.all("/api/auth/*splat", toNodeHandler(auth));

// JSON body parser
app.use(express.json({ limit: "2mb" }));

// URL encoded body parser
app.use(express.urlencoded({ extended: true }));

// Root API
app.get("/", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "EcoNexa API is running",
  });
});

// Central API routes
app.use("/api/v1", router);

// Global error handler
app.use(globalErrorHandler);

export default app;
