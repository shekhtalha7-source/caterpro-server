
import Stripe from "stripe";
import AppError from "../errors/AppError.js";
import { env } from "./env.js";

// Lazily created Stripe client (official SDK).
// It is only created on first use, so a missing STRIPE_SECRET_KEY never
// blocks application startup - Stripe routes simply return 503 until configured.
let stripeClient: Stripe | null = null;

export const getStripe = (): Stripe => {
  if (!env.STRIPE_SECRET_KEY) {
    throw new AppError(
      503,
      "Stripe is not configured. Add STRIPE_SECRET_KEY to your .env file"
    );
  }

  if (!stripeClient) {
    // Uses the account's default API version; key comes from the environment
    stripeClient = new Stripe(env.STRIPE_SECRET_KEY);
  }

  return stripeClient;
};
