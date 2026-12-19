import express from "express";
import cors from "cors";

import { env } from "./config/env";
import router from "./routes/index";
import globalErrorHandler from "./middlewares/globalErrorHandler";

const app = express();

// CORS middleware
app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  }),
);

// JSON body parser
app.use(express.json());

// URL encoded body parser
app.use(express.urlencoded({ extended: true }));

// Root API
app.get("/", (req, res) => {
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
