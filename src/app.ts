
import express from "express";
import cors from "cors";
import { connectDB } from "./config/mongodb.js";
import { createDatabaseIndexes } from "./config/database-indexes.js";
import routes from "./routes/index.js";
import { env } from "./config/env.js";
import AppError from "./errors/AppError.js";
import { globalErrorHandler } from "./middlewares/globalErrorHandler.js";

const app = express();

// 1. Trust reverse proxy in production hosting environments
if (env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

// 2. CORS Configuration
app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,

    // UPDATED: Explicitly allow required HTTP methods
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],

    // UPDATED: Allow required request headers
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

let databaseInitialization: Promise<void> | null = null;

app.use(async (_req, _res, next) => {
  try {
    if (!databaseInitialization) {
      databaseInitialization = (async () => {
        const db = await connectDB();
        await createDatabaseIndexes(db);
      })().catch((error) => {
        databaseInitialization = null;
        throw error;
      });
    }

    await databaseInitialization;
    next();
  } catch (error) {
    next(error);
  }
});

// 3. Health Check Route
app.get("/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "CaterPro API is running",
  });
});

// 4. Stripe Webhook - RAW body must come before express.json()
app.use(
  "/api/payments/webhook/stripe",
  express.raw({ type: "application/json" })
);

// 5. Parse JSON request body
app.use(express.json());

// 6. NEW: CSRF / Origin Protection
// Browser state-changing requests must come from our frontend.
app.use((req, _res, next) => {
  const protectedMethods = ["POST", "PUT", "PATCH", "DELETE"];

  if (!protectedMethods.includes(req.method)) {
    return next();
  }

  // Requests without Origin are allowed for server-to-server clients.
  // Browser requests normally include Origin.
  const requestOrigin = req.headers.origin;

  if (!requestOrigin) {
    return next();
  }

  try {
    // Compare normalized origins
    const allowedOrigin = new URL(env.CLIENT_URL).origin;
    const receivedOrigin = new URL(requestOrigin).origin;

    if (receivedOrigin !== allowedOrigin) {
      return next(
        new AppError(403, "Request origin is not allowed")
      );
    }

    next();
  } catch {
    next(new AppError(403, "Invalid request origin"));
  }
});

// 7. Main API Routes
app.use("/api", routes);

// 8. Handle Unknown Routes
app.use((_req, _res, next) => {
  next(new AppError(404, "API route not found"));
});

// 9. Global Error Handler
app.use(globalErrorHandler);

export default app;
