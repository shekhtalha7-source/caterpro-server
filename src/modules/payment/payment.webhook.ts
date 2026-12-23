
import type { Request, Response } from "express";
import Stripe from "stripe";
import AppError from "../../errors/AppError.js";
import { env } from "../../config/env.js";
import { PaymentService } from "./payment.service.js";
import sendResponse from "../../utils/sendResponse.js";

// Stripe webhook (POST /api/payments/webhook/stripe).
//
// Security model (there is NO JWT here on purpose):
// - The route is mounted behind express.raw() in app.ts, so req.body is
//   the untouched raw Buffer (express.json() never sees this path).
// - Authenticity comes from the Stripe-Signature header, verified by the
//   official SDK against STRIPE_WEBHOOK_SECRET (HMAC-SHA256).
// - All state changes happen inside PaymentService.handleStripeEvent
//   using atomic status transitions, so duplicate deliveries are no-ops.
const handleStripeWebhook = async (req: Request, res: Response) => {
  // 1. Webhook secret must exist (never logged, never exposed)
  if (!env.STRIPE_WEBHOOK_SECRET) {
    throw new AppError(
      503,
      "Stripe webhook is not configured. Set STRIPE_WEBHOOK_SECRET in the environment"
    );
  }

  // 2. Signature header must be present
  const signature = req.headers["stripe-signature"];

  if (!signature || typeof signature !== "string") {
    throw new AppError(400, "Missing Stripe-Signature header");
  }

  // 3. Raw body required (guards against middleware misconfiguration)
  if (!Buffer.isBuffer(req.body)) {
    throw new AppError(
      400,
      "Stripe webhook requires the raw request body"
    );
  }

  // 4. Verify signature - throws on any mismatch (tampered/invalid).
  //    Uses the STATIC verifier: webhook verification depends only on
  //    STRIPE_WEBHOOK_SECRET, never on STRIPE_SECRET_KEY (this handler
  //    never calls the Stripe API - it only verifies and updates the DB).
  let event: Stripe.Event;

  try {
    event = Stripe.webhooks.constructEvent(
      req.body,
      signature,
      env.STRIPE_WEBHOOK_SECRET
    );
  } catch (error) {
    // Configuration errors keep their real status (e.g. 503), only
    // verification failures become 400 - never mask one as the other
    if (error instanceof AppError) {
      throw error;
    }

    throw new AppError(400, "Invalid Stripe webhook signature");
  }

  // 5. Process the verified event (idempotent)
  const result = await PaymentService.handleStripeEvent(event);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Webhook processed",
    data: result,
  });
};

export { handleStripeWebhook };
