import express from "express";
import cors from "cors";

import router from "./routes/index";
import globalErrorHandler from "./middlewares/globalErrorHandler";

const app = express();

// CORS middleware
app.use(cors());

// JSON body parser
app.use(express.json());

// URL encoded body parser
app.use(express.urlencoded({ extended: true }));

// Root API
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "API is running",
  });
});

// Central API routes
app.use("/api/v1", router);

// Global error handler
app.use(globalErrorHandler);

export default app;