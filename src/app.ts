
import express from "express";
import cors from "cors";
import routes from "./routes/index.js";
import { env } from "./config/env.js";
import AppError from "./errors/AppError.js";
import { globalErrorHandler } from "./middlewares/globalErrorHandler.js";

const app = express();

// 1. CORS Configuration
app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  })
);

// 2. Stripe webhook: the RAW body must reach the handler untouched, so
//    this parser is mounted BEFORE express.json() and only for the
//    webhook path. express.json() below skips it (body already parsed).
app.use(
  "/api/payments/webhook/stripe",
  express.raw({ type: "application/json" })
);

// 3. Parse JSON request body (all other routes)
app.use(express.json());

// Main API Routes
app.use("/api", routes);

// 3. Health Check Route
app.get("/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "CaterPro API is running",
  });
});

// 4. Handle Unknown Routes
app.use((_req, _res, next) => {
  next(new AppError(404, "API route not found"));
});

// 5. Global Error Handler
app.use(globalErrorHandler);

export default app;
