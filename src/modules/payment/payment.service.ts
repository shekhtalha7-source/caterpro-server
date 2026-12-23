
import { MongoServerError, ObjectId } from "mongodb";
import type Stripe from "stripe";
import AppError from "../../errors/AppError.js";
import { env } from "../../config/env.js";
import { getStripe } from "../../config/stripe.js";
import { PaymentRepository } from "./payment.repository.js";
import type {
  IPayment,
  InitiatePaymentInput,
  PaymentGateway,
  VerifyPaymentInput,
} from "./payment.interface.js";
import { BookingRepository } from "../booking/booking.repository.js";
import type { AuthUser } from "../../types/express.js";

// Result of asking the gateway about a transaction
interface GatewayVerification {
  verified: boolean;
  transactionId?: string;
}

// A created gateway session: where to send the customer, plus the
// Stripe Checkout Session id (stripe only) for webhook correlation
interface GatewaySession {
  url: string;
  sessionId?: string;
}

// Saved payments always have an _id, this keeps the code type-safe
const getPaymentId = (payment: IPayment): ObjectId => {
  if (!payment._id) {
    throw new AppError(500, "Payment data is incomplete");
  }

  return payment._id;
};

// Check whether a gateway has credentials configured on the server
const getGatewayConfigError = (
  gateway: PaymentGateway
): string | null => {
  if (gateway === "sslcommerz") {
    if (!env.SSLCOMMERZ_STORE_ID || !env.SSLCOMMERZ_STORE_PASSWORD) {
      return "SSLCommerz is not configured. Add SSLCOMMERZ_STORE_ID and SSLCOMMERZ_STORE_PASSWORD to your .env file";
    }

    return null;
  }

  if (!env.STRIPE_SECRET_KEY) {
    return "Stripe is not configured. Add STRIPE_SECRET_KEY to your .env file";
  }

  return null;
};

// ---------------------------------------------------------------
// Gateway calls (server to server - secrets never leave the backend)
// ---------------------------------------------------------------

// Ask SSLCommerz to create a payment session
const createSslcommerzSession = async (
  payment: IPayment,
  tranId: string
): Promise<string> => {
  const body = new URLSearchParams({
    store_id: env.SSLCOMMERZ_STORE_ID,
    store_passwd: env.SSLCOMMERZ_STORE_PASSWORD,
    total_amount: payment.amount.toFixed(2),
    currency: "BDT",
    tran_id: tranId,
    // Frontend pages that must call POST /api/payments/verify after the redirect
    success_url: `${env.CLIENT_URL}/payment/success`,
    fail_url: `${env.CLIENT_URL}/payment/failure`,
    cancel_url: `${env.CLIENT_URL}/payment/cancel`,
    cus_name: "CaterPro Customer",
    cus_email: "customer@caterpro.com",
    cus_add1: "Dhaka",
    cus_city: "Dhaka",
    cus_country: "Bangladesh",
    cus_phone: "01700000000",
    shipping_method: "NO",
    product_name: `CaterPro booking ${payment.bookingId.toString()}`,
    product_category: "Catering",
    product_profile: "general",
  });

  const response = await fetch(
    `${env.SSLCOMMERZ_BASE_URL}/gwprocess/v4/api.php`,
    { method: "POST", body }
  );

  const data = (await response.json()) as {
    status?: { value?: string };
    GatewayPageURL?: string;
    failedreason?: string;
  };

  if (data.status?.value !== "SUCCESS" || !data.GatewayPageURL) {
    throw new AppError(
      502,
      `SSLCommerz session failed: ${data.failedreason || "unknown error"}`
    );
  }

  return data.GatewayPageURL;
};

// Ask Stripe to create a Hosted Checkout Session (official SDK).
// The amount always comes from the server-side payment record, which was
// itself computed from the booking - the frontend never sends an amount.
const createStripeSession = async (
  payment: IPayment
): Promise<GatewaySession> => {
  const session = await getStripe().checkout.sessions.create({
    mode: "payment",
    line_items: [
      {
        price_data: {
          currency: "bdt",
          // Stripe uses the smallest currency unit (BDT has 2 decimals)
          unit_amount: Math.round(payment.amount * 100),
          product_data: {
            name: `CaterPro booking ${payment.bookingId.toString()}`,
          },
        },
        quantity: 1,
      },
    ],
    // The session id is appended so the success page can DISPLAY status
    // (it never marks anything as paid - the webhook / verify does that)
    success_url: `${env.CLIENT_URL}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${env.CLIENT_URL}/payment/cancel`,
    client_reference_id: payment.bookingId.toString(),
    // Lets the webhook fall back to this payment if the session id lookup fails
    metadata: {
      paymentId: payment._id ? payment._id.toString() : "",
      bookingId: payment.bookingId.toString(),
    },
  });

  if (!session.url || !session.id) {
    throw new AppError(502, "Stripe session failed: no session returned");
  }

  return { url: session.url, sessionId: session.id };
};

// Create the payment session for the chosen gateway
// (SSLCommerz and Stripe stay in separate functions on purpose)
const createGatewaySession = async (
  payment: IPayment,
  tranId: string
): Promise<GatewaySession> => {
  if (payment.gateway === "sslcommerz") {
    const url = await createSslcommerzSession(payment, tranId);

    return { url };
  }

  return createStripeSession(payment);
};

// Ask the gateway whether this transaction was really paid.
// Every reference comes from the frontend, so it is only ever used to
// LOOK UP data at the gateway - it is then cross-checked against THIS
// payment record before anything can be marked as paid.
const verifyWithGateway = async (
  payment: IPayment,
  referenceId: string
): Promise<GatewayVerification> => {
  const paymentIdStr = payment._id ? payment._id.toString() : "";

  if (payment.gateway === "sslcommerz") {
    const url = new URL("/gwprocess/v4/api.php", env.SSLCOMMERZ_BASE_URL);
    url.searchParams.set("val_id", referenceId);
    url.searchParams.set("store_id", env.SSLCOMMERZ_STORE_ID);
    url.searchParams.set("store_passwd", env.SSLCOMMERZ_STORE_PASSWORD);
    url.searchParams.set("format", "json");

    const response = await fetch(url);

    const data = (await response.json()) as {
      status?: string;
      tran_id?: string;
      amount?: string | number;
      currency?: string;
      bank_tran_id?: string;
    };

    // Only "VALID" from SSLCommerz means the money really arrived
    if (data.status === "VALID") {
      // Correlation: the validated transaction must be the one WE
      // initiated for THIS payment (tran_id was our payment id)
      if (data.tran_id && data.tran_id !== paymentIdStr) {
        throw new AppError(
          402,
          "Payment reference does not match this payment"
        );
      }

      // Amount must equal the server-side payment amount
      if (
        data.amount !== undefined &&
        data.amount !== "" &&
        !Number.isNaN(Number(data.amount)) &&
        Math.abs(Number(data.amount) - payment.amount) > 0.01
      ) {
        throw new AppError(402, "Payment amount does not match this payment");
      }

      // Currency must be BDT
      if (data.currency && data.currency.toUpperCase() !== "BDT") {
        throw new AppError(402, "Payment currency does not match this payment");
      }

      return {
        verified: true,
        transactionId: data.bank_tran_id || referenceId,
      };
    }

    return { verified: false };
  }

  // Stripe: the reference must be the Checkout Session WE stored for this
  // payment. An arbitrary frontend-supplied session id (e.g. one from
  // another customer or an older attempt) is rejected before any network
  // call happens.
  if (!payment.stripeSessionId || payment.stripeSessionId !== referenceId) {
    throw new AppError(402, "Payment reference does not match this payment");
  }

  // Retrieve the Checkout Session with the official SDK (no raw fetch)
  let session: Stripe.Checkout.Session;

  try {
    session = await getStripe().checkout.sessions.retrieve(referenceId);
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    throw new AppError(
      502,
      `Stripe verification failed: ${error instanceof Error ? error.message : "unknown error"}`
    );
  }

  // The retrieved session must still be the payment's active session
  if (session.id !== payment.stripeSessionId) {
    throw new AppError(402, "Payment reference does not match this payment");
  }

  // Booking / payment references written by us at session creation
  if (
    !session.metadata ||
    session.metadata.paymentId !== paymentIdStr ||
    session.metadata.bookingId !== payment.bookingId.toString()
  ) {
    throw new AppError(402, "Payment reference does not match this payment");
  }

  // Amount must equal the server-side amount in Stripe's smallest unit
  if (session.amount_total !== Math.round(payment.amount * 100)) {
    throw new AppError(402, "Payment amount does not match this payment");
  }

  // Currency must be BDT
  if (session.currency !== "bdt") {
    throw new AppError(402, "Payment currency does not match this payment");
  }

  // Stripe must say the money arrived
  if (session.payment_status !== "paid") {
    return { verified: false };
  }

  // A paid Checkout Session always carries a PaymentIntent - without it
  // the data is inconsistent, so never mark the payment paid
  if (typeof session.payment_intent !== "string") {
    throw new AppError(402, "Payment intent reference is missing");
  }

  return {
    verified: true,
    transactionId: session.payment_intent,
  };
};

// ---------------------------------------------------------------
// Main service functions
// ---------------------------------------------------------------

// 1, Initiate full payment for the customer's own completed booking
const initiatePayment = async (
  customerId: string,
  input: InitiatePaymentInput
) => {
  // Validate booking id
  if (!input.bookingId || !ObjectId.isValid(input.bookingId)) {
    throw new AppError(400, "Invalid booking ID");
  }

  // Booking must exist and belong to this customer
  const booking = await BookingRepository.findBookingById(input.bookingId);

  if (!booking) {
    throw new AppError(404, "Booking not found");
  }

  if (booking.customerId !== customerId) {
    throw new AppError(403, "You can only pay for your own booking");
  }

  // Business rule: full payment only after the service is completed
  if (booking.status !== "completed") {
    throw new AppError(
      400,
      "Payment is only allowed after the booking is completed"
    );
  }

  // Choose the gateway
  const gateway: PaymentGateway = input.gateway ?? "sslcommerz";

  if (gateway !== "sslcommerz" && gateway !== "stripe") {
    throw new AppError(400, "Invalid payment gateway");
  }

  // The gateway must be configured on the server first
  const configError = getGatewayConfigError(gateway);
  if (configError) {
    throw new AppError(503, configError);
  }

  // Amount always comes from the database booking record
  const amount = booking.totalAmount;

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new AppError(400, "Invalid booking amount");
  }

  // One payment per booking - prevent duplicate payments
  const existingPayment = await PaymentRepository.findPaymentByBookingId(
    input.bookingId
  );

  if (existingPayment) {
    if (existingPayment.status === "paid") {
      throw new AppError(409, "This booking has already been paid");
    }

    if (existingPayment.status === "refunded") {
      throw new AppError(
        409,
        "This booking payment was refunded and cannot be paid again"
      );
    }
  }

  const now = new Date();
  let payment: IPayment;

  if (existingPayment) {
    // Conditional atomic reset: only a pending/failed payment can be
    // reused. If a webhook confirms payment between our read above and
    // this write, the transition matches nothing and returns null -
    // so a paid payment can never be overwritten back to pending.
    const reused = await PaymentRepository.transitionPaymentStatus(
      getPaymentId(existingPayment).toString(),
      ["pending", "failed"],
      { status: "pending", gateway, amount }
    );

    if (!reused) {
      // Re-read to report the real reason for the conflict
      const fresh = await PaymentRepository.findPaymentById(
        getPaymentId(existingPayment).toString()
      );

      if (fresh?.status === "refunded") {
        throw new AppError(
          409,
          "This booking payment was refunded and cannot be paid again"
        );
      }

      throw new AppError(409, "This booking has already been paid");
    }

    payment = reused;
  } else {
    const newPayment: IPayment = {
      bookingId: new ObjectId(input.bookingId),
      customerId,
      amount,
      currency: "BDT",
      gateway,
      status: "pending",
      createdAt: now,
      updatedAt: now,
    };

    try {
      const result = await PaymentRepository.createPayment(newPayment);
      payment = { _id: result.insertedId, ...newPayment };
    } catch (error) {
      // Duplicate key: a payment already exists for this booking
      if (error instanceof MongoServerError && error.code === 11000) {
        throw new AppError(409, "A payment already exists for this booking");
      }

      throw error;
    }
  }

  // Ask the gateway to create a payment session
  try {
    const session = await createGatewaySession(
      payment,
      getPaymentId(payment).toString()
    );

    // Stripe: remember the Checkout Session id so the webhook can find
    // this payment record when the event arrives.
    // Conditional atomic store: if the payment settled while the session
    // was being created, we must NOT store the new session or hand out a
    // checkout URL for an already-paid payment.
    let finalPayment = payment;

    if (session.sessionId) {
      const withSession = await PaymentRepository.transitionPaymentStatus(
        getPaymentId(payment).toString(),
        ["pending", "failed"],
        { stripeSessionId: session.sessionId }
      );

      if (!withSession) {
        const fresh = await PaymentRepository.findPaymentById(
          getPaymentId(payment).toString()
        );

        if (fresh?.status === "refunded") {
          throw new AppError(
            409,
            "This booking payment was refunded and cannot be paid again"
          );
        }

        throw new AppError(409, "This booking has already been paid");
      }

      finalPayment = withSession;
    }

    return { payment: finalPayment, redirectUrl: session.url };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    throw new AppError(502, "Could not connect to the payment gateway");
  }
};

// 2, Verify a payment with the gateway (the frontend is never trusted)
const verifyPayment = async (
  user: AuthUser,
  input: VerifyPaymentInput
) => {
  // Validate payment id
  if (!input.paymentId || !ObjectId.isValid(input.paymentId)) {
    throw new AppError(400, "Invalid payment ID");
  }

  const payment = await PaymentRepository.findPaymentById(input.paymentId);

  if (!payment) {
    throw new AppError(404, "Payment not found");
  }

  // Only the owner (or an admin) can verify a payment
  if (user.role !== "admin" && payment.customerId !== user.id) {
    throw new AppError(403, "You cannot verify this payment");
  }

  const paymentId = getPaymentId(payment).toString();

  // Already verified - safe to call again
  if (payment.status === "paid") {
    return payment;
  }

  const referenceId =
    typeof input.referenceId === "string" ? input.referenceId.trim() : "";

  // No reference = the frontend reports failure or cancellation.
  // Marking your own payment as failed only harms yourself, so this is safe.
  // Guarded transition: it can only move pending -> failed, so a payment
  // already marked paid by the webhook is never overwritten.
  if (!referenceId) {
    const failed = await PaymentRepository.transitionPaymentStatus(
      paymentId,
      ["pending"],
      { status: "failed" }
    );

    return failed ?? payment;
  }

  // The gateway must be configured before anything can be verified
  const configError = getGatewayConfigError(payment.gateway);
  if (configError) {
    throw new AppError(503, configError);
  }

  // Ask the gateway - frontend success messages are never trusted
  let verification: GatewayVerification;

  try {
    verification = await verifyWithGateway(payment, referenceId);
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    throw new AppError(502, "Could not connect to the payment gateway");
  }

  // Gateway says the money did not arrive → record the failure
  // (pending -> failed only; never downgrades a paid payment)
  if (!verification.verified) {
    await PaymentRepository.transitionPaymentStatus(paymentId, ["pending"], {
      status: "failed",
    });

    throw new AppError(402, "Payment verification failed");
  }

  // Gateway confirms the payment → mark as paid.
  // Atomic pending/failed -> paid: if the webhook already flipped it,
  // this is a no-op and we return the current record instead.
  const updatedPayment = await PaymentRepository.transitionPaymentStatus(
    paymentId,
    ["pending", "failed"],
    {
      status: "paid",
      transactionId: verification.transactionId || referenceId,
      paidAt: new Date(),
    }
  );

  if (updatedPayment) {
    return updatedPayment;
  }

  // Transition did not apply - the payment must already be paid
  const current = await PaymentRepository.findPaymentById(paymentId);

  if (!current) {
    throw new AppError(404, "Payment not found");
  }

  return current;
};

// 3, Get My Payments (customer sees only own payments)
const getMyPayments = async (customerId: string) => {
  const payments = await PaymentRepository.findPaymentsByCustomer(
    customerId
  );

  return payments;
};

// 4, Get Payment By Booking (customer, package manager or admin)
const getPaymentByBooking = async (
  bookingId: string,
  user: AuthUser
) => {
  if (!ObjectId.isValid(bookingId)) {
    throw new AppError(400, "Invalid booking ID");
  }

  const booking = await BookingRepository.findBookingById(bookingId);

  if (!booking) {
    throw new AppError(404, "Booking not found");
  }

  // Ownership check
  const isOwner = booking.customerId === user.id;
  const isPackageManager = booking.managerId === user.id;
  const isAdmin = user.role === "admin";

  if (!isAdmin && !isOwner && !isPackageManager) {
    throw new AppError(403, "You are not allowed to view this payment");
  }

  const payment = await PaymentRepository.findPaymentByBookingId(bookingId);

  if (!payment) {
    throw new AppError(404, "No payment found for this booking");
  }

  return payment;
};

// 5, Get Payment By ID (owner or admin)
const getPaymentById = async (id: string, user: AuthUser) => {
  if (!ObjectId.isValid(id)) {
    throw new AppError(400, "Invalid payment ID");
  }

  const payment = await PaymentRepository.findPaymentById(id);

  if (!payment) {
    throw new AppError(404, "Payment not found");
  }

  if (user.role !== "admin" && payment.customerId !== user.id) {
    throw new AppError(403, "You are not allowed to view this payment");
  }

  return payment;
};

// ---------------------------------------------------------------
// 6, Stripe webhook events (ONLY reached after signature verification)
// ---------------------------------------------------------------

// Locate the payment record for a Checkout Session.
// ONLY the stored active stripeSessionId can match. Sessions from older
// attempts carry the same paymentId metadata but a different session id,
// so a stale session can never reach - or update - the payment record.
const findPaymentForSession = async (session: Stripe.Checkout.Session) => {
  return PaymentRepository.findPaymentByStripeSessionId(session.id);
};

// Full validation of an incoming session against the payment record.
// Returns null when everything matches, otherwise a rejection reason.
// Nothing is ever written to the database when a reason is returned.
const validateSessionForPayment = (
  session: Stripe.Checkout.Session,
  payment: IPayment
): string | null => {
  if (!payment._id) {
    return "payment_incomplete";
  }

  // Active session check: only the currently stored session may update
  // this payment (protects newer attempts from older sessions)
  if (session.id !== payment.stripeSessionId) {
    return "stale_session";
  }

  // Booking / payment references written by us at session creation -
  // metadata alone is never sufficient authorization
  if (
    !session.metadata ||
    session.metadata.paymentId !== payment._id.toString() ||
    session.metadata.bookingId !== payment.bookingId.toString()
  ) {
    return "reference_mismatch";
  }

  if (
    session.client_reference_id &&
    session.client_reference_id !== payment.bookingId.toString()
  ) {
    return "reference_mismatch";
  }

  // Amount must equal the server-side payment amount (Stripe's smallest
  // currency unit) - a mismatched session can never mark this paid
  if (session.amount_total !== Math.round(payment.amount * 100)) {
    return "amount_mismatch";
  }

  // Currency must be BDT
  if (session.currency !== "bdt") {
    return "currency_mismatch";
  }

  return null;
};

// checkout.session.completed → mark the payment paid (idempotent)
const markPaymentPaidFromSession = async (
  session: Stripe.Checkout.Session
) => {
  const payment = await findPaymentForSession(session);

  if (!payment) {
    // Unknown or stale session (e.g. an older attempt). Answer HTTP 200
    // with handled:false so Stripe does not retry forever - but the
    // payment record is NOT touched.
    console.error(
      `Stripe webhook: no active payment found for checkout session ${session.id}`
    );

    return { handled: false, reason: "payment_not_found" };
  }

  // Issue 4: reject ANY inconsistent session data before considering paid
  const invalid = validateSessionForPayment(session, payment);

  if (invalid) {
    console.error(
      `Stripe webhook: rejected checkout session ${session.id}: ${invalid}`
    );

    return { handled: false, reason: invalid };
  }

  // Stripe itself must say the money arrived
  if (session.payment_status !== "paid") {
    return { handled: false, reason: "session_not_paid" };
  }

  // Duplicate delivery / already verified via POST /payments/verify
  if (payment.status === "paid") {
    return { handled: true, status: "paid" as const, duplicate: true };
  }

  // A paid Checkout Session always carries a PaymentIntent - without it
  // the data is inconsistent, so never mark the payment paid
  if (typeof session.payment_intent !== "string") {
    console.error(
      `Stripe webhook: rejected checkout session ${session.id}: payment_intent_missing`
    );

    return { handled: false, reason: "payment_intent_missing" };
  }

  // Atomic pending/failed -> paid: only the first delivery wins,
  // every later duplicate is a no-op
  const paid = await PaymentRepository.transitionPaymentStatus(
    getPaymentId(payment).toString(),
    ["pending", "failed"],
    {
      status: "paid",
      transactionId: session.payment_intent,
      paidAt: new Date(),
    }
  );

  if (!paid) {
    return { handled: true, status: "paid" as const, duplicate: true };
  }

  return { handled: true, status: "paid" as const };
};

// Process a verified Stripe event.
// Booking records are intentionally NOT modified here: the booking
// lifecycle (pending -> ... -> completed) and its statuses stay exactly
// as approved - the payment record is the single source of payment truth.
const handleStripeEvent = async (event: Stripe.Event) => {
  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;

    // Stripe itself must say the money arrived - never trust anything else
    if (session.payment_status !== "paid") {
      return { handled: false, reason: "session_not_paid" };
    }

    return markPaymentPaidFromSession(session);
  }

  if (event.type === "checkout.session.expired") {
    const session = event.data.object as Stripe.Checkout.Session;

    // Only the ACTIVE session can fail this payment - an expired event
    // from an older attempt must never mark a newer attempt failed
    const payment = await findPaymentForSession(session);

    if (!payment) {
      return { handled: false, reason: "payment_not_found" };
    }

    const invalid = validateSessionForPayment(session, payment);

    if (invalid) {
      console.error(
        `Stripe webhook: rejected expired session ${session.id}: ${invalid}`
      );

      return { handled: false, reason: invalid };
    }

    if (payment.status !== "pending") {
      return { handled: true, status: payment.status, duplicate: true };
    }

    // Abandoned checkout: pending -> failed (guarded, idempotent)
    const failed = await PaymentRepository.transitionPaymentStatus(
      getPaymentId(payment).toString(),
      ["pending"],
      { status: "failed" }
    );

    if (!failed) {
      const current = await PaymentRepository.findPaymentById(
        getPaymentId(payment).toString()
      );

      return { handled: true, status: current?.status ?? "failed" };
    }

    return { handled: true, status: failed.status };
  }

  // Other events (e.g. charge.refunded in a future iteration) are
  // acknowledged but ignored
  return { handled: false, reason: "event_ignored" };
};

export const PaymentService = {
  initiatePayment,
  verifyPayment,
  getMyPayments,
  getPaymentByBooking,
  getPaymentById,
  handleStripeEvent,
};
