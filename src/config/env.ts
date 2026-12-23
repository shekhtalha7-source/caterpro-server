
import dotenv from "dotenv";

dotenv.config();

export const env = {
  PORT: Number(process.env.PORT) || 5000,

  NODE_ENV: process.env.NODE_ENV || "development",

  CLIENT_URL: process.env.CLIENT_URL || "http://localhost:3000",

  // MongoDB connection (MONGODB_URL accepted as a legacy fallback)
  MONGODB_URI: process.env.MONGODB_URI || process.env.MONGODB_URL || "",

  // Database name
  DB_NAME: process.env.DB_NAME || "caterpro",

  // Secret used to sign and verify JWT access tokens
  JWT_SECRET: process.env.JWT_SECRET || "",

  // Payment gateways (leave empty until you have real credentials)
  SSLCOMMERZ_STORE_ID: process.env.SSLCOMMERZ_STORE_ID || "",
  SSLCOMMERZ_STORE_PASSWORD: process.env.SSLCOMMERZ_STORE_PASSWORD || "",
  SSLCOMMERZ_BASE_URL:
    process.env.SSLCOMMERZ_BASE_URL || "https://securepay.sslcommerz.com",
  STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY || "",

  // Stripe webhook signing secret (whsec_...) - OPTIONAL at startup.
  // Required only when a webhook event arrives; the webhook handler
  // returns a clear error if it is not configured yet.
  STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET || "",
};

// Check that required environment variables are present.
// In production this throws (clear failure at startup);
// in development it only warns so the server can still run.
export const validateEnv = (): void => {
  const required = ["MONGODB_URI", "JWT_SECRET", "CLIENT_URL"] as const;

  const missing = required.filter((name) => !env[name]);

  if (missing.length === 0) {
    return;
  }

  const message = `Missing required environment variables: ${missing.join(", ")}`;

  if (env.NODE_ENV === "production") {
    throw new Error(message);
  }

  console.warn(`Warning: ${message}`);
};
