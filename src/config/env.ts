
import dotenv from "dotenv";

dotenv.config();

const NODE_ENV = process.env.NODE_ENV || "development";
const PORT = Number(process.env.PORT) || 5000;
const IS_PRODUCTION = NODE_ENV === "production";

export const env = {
  PORT,
  NODE_ENV,

  // Frontend URL
  CLIENT_URL:
    process.env.CLIENT_URL ||
    (IS_PRODUCTION ? "" : "http://localhost:3000"),

  // MongoDB
  MONGODB_URI:
    process.env.MONGODB_URI || process.env.MONGODB_URL || "",

  DB_NAME: process.env.DB_NAME || "caterpro",

  // Legacy JWT
  JWT_SECRET: process.env.JWT_SECRET || "",

  // Better Auth
  BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET || "",

  BETTER_AUTH_URL:
    process.env.BETTER_AUTH_URL ||
    (IS_PRODUCTION ? "" : `http://localhost:${PORT}`),

  // Admin Registration
  ADMIN_SIGNUP_CODE: process.env.ADMIN_SIGNUP_CODE || "",

  // SSLCommerz
  SSLCOMMERZ_STORE_ID: process.env.SSLCOMMERZ_STORE_ID || "",

  SSLCOMMERZ_STORE_PASSWORD:
    process.env.SSLCOMMERZ_STORE_PASSWORD || "",

  SSLCOMMERZ_BASE_URL:
    process.env.SSLCOMMERZ_BASE_URL ||
    "https://securepay.sslcommerz.com",

  // Stripe
  STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY || "",

  STRIPE_WEBHOOK_SECRET:
    process.env.STRIPE_WEBHOOK_SECRET || "",

  // Resend
  RESEND_API_KEY: process.env.RESEND_API_KEY || "",

  RESEND_FROM_EMAIL: process.env.RESEND_FROM_EMAIL || "",
};

const isValidUrl = (value: string): boolean => {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};

export const validateEnv = (): void => {
  // Required environment variables
  const required = [
    "MONGODB_URI",
    "JWT_SECRET",
    "CLIENT_URL",
    "BETTER_AUTH_SECRET",
    "BETTER_AUTH_URL",
    "ADMIN_SIGNUP_CODE",
  ] as const;

  const missing = required.filter((name) => !env[name]);

  const configurationErrors: string[] = [];

  if (missing.length > 0) {
    configurationErrors.push(
      `Missing required environment variables: ${missing.join(", ")}`
    );
  }

  // Production URL validation
  if (IS_PRODUCTION) {
    if (env.CLIENT_URL && !isValidUrl(env.CLIENT_URL)) {
      configurationErrors.push("CLIENT_URL must be a valid HTTP/HTTPS URL");
    }

    if (env.BETTER_AUTH_URL && !isValidUrl(env.BETTER_AUTH_URL)) {
      configurationErrors.push(
        "BETTER_AUTH_URL must be a valid HTTP/HTTPS URL"
      );
    }

    if (
      (env.CLIENT_URL && !env.CLIENT_URL.startsWith("https://")) ||
      (env.BETTER_AUTH_URL &&
        !env.BETTER_AUTH_URL.startsWith("https://"))
    ) {
      configurationErrors.push("Production URLs must use HTTPS");
    }
  }

  // SSLCommerz credentials must be provided together
  if (
    Boolean(env.SSLCOMMERZ_STORE_ID) !==
    Boolean(env.SSLCOMMERZ_STORE_PASSWORD)
  ) {
    configurationErrors.push(
      "Both SSLCOMMERZ_STORE_ID and SSLCOMMERZ_STORE_PASSWORD are required together"
    );
  }

  // Stripe webhook secret is required when Stripe is enabled
  if (env.STRIPE_SECRET_KEY && !env.STRIPE_WEBHOOK_SECRET) {
    configurationErrors.push(
      "STRIPE_WEBHOOK_SECRET is required when Stripe is enabled"
    );
  }

  // Resend credentials must be provided together
  if (
    Boolean(env.RESEND_API_KEY) !==
    Boolean(env.RESEND_FROM_EMAIL)
  ) {
    configurationErrors.push(
      "Both RESEND_API_KEY and RESEND_FROM_EMAIL are required together"
    );
  }

  if (configurationErrors.length > 0) {
    const message = configurationErrors.join("\n");

    if (IS_PRODUCTION) {
      throw new Error(`Environment configuration error:\n${message}`);
    }

    console.warn(`Environment configuration warning:\n${message}`);
  }
};
