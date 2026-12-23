
import { Router } from "express";
import { PaymentController } from "./payment.controller.js";
import authenticate from "../../middlewares/authenticate.js";
import authorize from "../../middlewares/authorize.js";

const router = Router();

// Stripe webhook - NO JWT authentication.
// It is authenticated by Stripe-Signature verification instead, and the
// raw body for it is provided by express.raw() mounted in app.ts
// BEFORE express.json(). Must stay a POST.
router.post("/webhook/stripe", PaymentController.handleStripeWebhook);

// Customer starts a full payment for a completed booking
router.post(
  "/initiate",
  authenticate,
  authorize("customer"),
  PaymentController.initiatePayment
);

// Backend verification after the gateway redirect (never trust the frontend)
router.post(
  "/verify",
  authenticate,
  authorize("customer", "admin"),
  PaymentController.verifyPayment
);

// Specific routes before "/:id"
router.get(
  "/my-payments",
  authenticate,
  authorize("customer"),
  PaymentController.getMyPayments
);

router.get(
  "/booking/:bookingId",
  authenticate,
  authorize("customer", "cateringManager", "admin"),
  PaymentController.getPaymentByBooking
);

router.get(
  "/:id",
  authenticate,
  authorize("customer", "admin"),
  PaymentController.getPaymentById
);

export default router;
