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
import { ActivityService } from "../activity/activity.service.js";
import type { AuthUser } from "../../types/express.js";

interface GatewayVerification {
  verified: boolean;
  transactionId?: string;
}

const payableStatuses = [
  "confirmed",
  "preparation",
  "in_progress",
  "completed",
];

const getPaymentId = (payment: IPayment): ObjectId => {
  if (!payment._id) {
    throw new AppError(500, "Payment data is incomplete");
  }

  return payment._id;
};

// ---------------------------------------------------------------
// Stripe configuration
// ---------------------------------------------------------------

const getStripeConfigError = (): string | null => {
  if (!env.STRIPE_SECRET_KEY) {
    return "Stripe is not configured. Add STRIPE_SECRET_KEY to your environment";
  }

  return null;
};

// ---------------------------------------------------------------
// Create Stripe Checkout Session
// ---------------------------------------------------------------

const createStripeSession = async (payment: IPayment) => {
  const paymentId = getPaymentId(payment).toString();

  const session = await getStripe().checkout.sessions.create({
    mode: "payment",

    line_items: [
      {
        price_data: {
          currency: "bdt",
          unit_amount: Math.round(payment.amount * 100),
          product_data: {
            name: `CaterPro booking ${payment.bookingId.toString()}`,
          },
        },
        quantity: 1,
      },
    ],

    // Stripe redirects customer here after successful payment
    success_url:
      `${env.CLIENT_URL}/payment/success?session_id={CHECKOUT_SESSION_ID}&payment_id=${paymentId}`,

    // Stripe redirects customer here if payment is cancelled
    cancel_url:
      `${env.CLIENT_URL}/payment/cancel?payment_id=${paymentId}`,

    client_reference_id: payment.bookingId.toString(),

    metadata: {
      paymentId,
      bookingId: payment.bookingId.toString(),
    },
  });

  if (!session.url || !session.id) {
    throw new AppError(502, "Stripe session failed: no session returned");
  }

  return {
    url: session.url,
    sessionId: session.id,
  };
};

// ---------------------------------------------------------------
// Verify Payment With Stripe
// ---------------------------------------------------------------

const verifyWithStripe = async (
  payment: IPayment,
  referenceId: string
): Promise<GatewayVerification> => {
  const paymentIdStr = getPaymentId(payment).toString();

  if (!payment.stripeSessionId || payment.stripeSessionId !== referenceId) {
    throw new AppError(402, "Payment reference does not match this payment");
  }

  let session: Stripe.Checkout.Session;

  try {
    session = await getStripe().checkout.sessions.retrieve(referenceId);
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    throw new AppError(
      502,
      `Stripe verification failed: ${
        error instanceof Error ? error.message : "unknown error"
      }`
    );
  }

  if (session.id !== payment.stripeSessionId) {
    throw new AppError(402, "Payment reference does not match this payment");
  }

  // Verify payment and booking references
  if (
    !session.metadata ||
    session.metadata.paymentId !== paymentIdStr ||
    session.metadata.bookingId !== payment.bookingId.toString()
  ) {
    throw new AppError(402, "Payment reference does not match this payment");
  }

  if (session.client_reference_id !== payment.bookingId.toString()) {
    throw new AppError(402, "Booking reference does not match this payment");
  }

  // Verify amount
  if (session.amount_total !== Math.round(payment.amount * 100)) {
    throw new AppError(402, "Payment amount does not match this payment");
  }

  // Verify currency
  if (session.currency !== "bdt") {
    throw new AppError(402, "Payment currency does not match this payment");
  }

  // Verify actual payment status
  if (session.payment_status !== "paid") {
    return { verified: false };
  }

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

// 1. Initiate Payment
const initiatePayment = async (
  customerId: string,
  input: InitiatePaymentInput
) => {
  if (!input.bookingId || !ObjectId.isValid(input.bookingId)) {
    throw new AppError(400, "Invalid booking ID");
  }

  // UPDATED: Stripe is the only supported gateway
  const gateway: PaymentGateway = "stripe";

  const configError = getStripeConfigError();

  if (configError) {
    throw new AppError(503, configError);
  }

  const booking = await BookingRepository.findBookingById(input.bookingId);

  if (!booking) {
    throw new AppError(404, "Booking not found");
  }

  if (booking.customerId !== customerId) {
    throw new AppError(403, "You can only pay for your own booking");
  }

  if (!payableStatuses.includes(booking.status)) {
  throw new AppError(
    400,
    "Payment is only allowed after booking confirmation"
  );
}

  const amount = booking.totalAmount;

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new AppError(400, "Invalid booking amount");
  }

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
    // Reuse an existing pending or failed payment
    const reused = await PaymentRepository.transitionPaymentStatus(
      getPaymentId(existingPayment).toString(),
      ["pending", "failed"],
      {
        status: "pending",
        gateway,
        amount,
        stripeSessionId: undefined,
      }
    );

    if (!reused) {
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

      payment = {
        _id: result.insertedId,
        ...newPayment,
      };
    } catch (error) {
      if (error instanceof MongoServerError && error.code === 11000) {
        throw new AppError(409, "A payment already exists for this booking");
      }

      throw error;
    }
  }

  // Create Stripe Checkout Session
  let session: Awaited<ReturnType<typeof createStripeSession>>;

  try {
    session = await createStripeSession(payment);
  } catch (error) {
    const failedPayment = await PaymentRepository.transitionPaymentStatus(
      getPaymentId(payment).toString(),
      ["pending"],
      { status: "failed" }
    );

    if (failedPayment?._id) {
      await ActivityService.logActivity({
        actorId: customerId,
        actorRole: "customer",
        action: "PAYMENT_FAILED",
        entityType: "payment",
        entityId: failedPayment._id,
        description:
          `Stripe Checkout session creation failed for booking ${failedPayment.bookingId.toString()}`,
      });
    }

    if (error instanceof AppError) {
      throw error;
    }

    throw new AppError(502, "Could not create Stripe payment session");
  }

  // Save Stripe Checkout Session ID
  const withSession = await PaymentRepository.transitionPaymentStatus(
    getPaymentId(payment).toString(),
    ["pending"],
    { stripeSessionId: session.sessionId }
  );

  if (!withSession) {
    throw new AppError(409, "Payment status changed. Please try again.");
  }

  return {
    payment: withSession,
    redirectUrl: session.url,
  };
};

// 2. Verify Payment
const verifyPayment = async (
  user: AuthUser,
  input: VerifyPaymentInput
) => {
  if (!input.paymentId || !ObjectId.isValid(input.paymentId)) {
    throw new AppError(400, "Invalid payment ID");
  }

  const payment = await PaymentRepository.findPaymentById(input.paymentId);

  if (!payment) {
    throw new AppError(404, "Payment not found");
  }

  if (user.role !== "admin" && payment.customerId !== user.id) {
    throw new AppError(403, "You cannot verify this payment");
  }

  const paymentId = getPaymentId(payment).toString();

  if (payment.status === "paid") {
    return payment;
  }

  const referenceId =
    typeof input.referenceId === "string" ? input.referenceId.trim() : "";

  if (!referenceId) {
    throw new AppError(400, "Stripe Checkout session reference is required");
  }

  if (payment.gateway !== "stripe") {
    throw new AppError(400, "Only Stripe payments are supported");
  }

  const configError = getStripeConfigError();

  if (configError) {
    throw new AppError(503, configError);
  }

  let verification: GatewayVerification;

  try {
    verification = await verifyWithStripe(payment, referenceId);
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    throw new AppError(502, "Could not connect to Stripe");
  }

  if (!verification.verified) {
    throw new AppError(402, "Stripe payment has not been completed");
  }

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
    if (updatedPayment._id) {
      await ActivityService.logActivity({
        actorId: user.id,
        actorRole: user.role,
        action: "PAYMENT_SUCCEEDED",
        entityType: "payment",
        entityId: updatedPayment._id,
        description:
          `Stripe payment succeeded for booking ${updatedPayment.bookingId.toString()}`,
      });
    }

    return updatedPayment;
  }

  // Another request or webhook may already have updated the payment
  const current = await PaymentRepository.findPaymentById(paymentId);

  if (!current) {
    throw new AppError(404, "Payment not found");
  }

  return current;
};

// 3. Get My Payments
const getMyPayments = async (customerId: string) => {
  return PaymentRepository.findPaymentsByCustomer(customerId);
};

// 4. Get Payment By Booking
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

// 5. Get Payment By ID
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
// Stripe webhook events
// ---------------------------------------------------------------

const findPaymentForSession = async (session: Stripe.Checkout.Session) => {
  return PaymentRepository.findPaymentByStripeSessionId(session.id);
};

const validateSessionForPayment = (
  session: Stripe.Checkout.Session,
  payment: IPayment
): string | null => {
  if (!payment._id) {
    return "payment_incomplete";
  }

  if (payment.gateway !== "stripe") {
    return "unsupported_gateway";
  }

  if (session.id !== payment.stripeSessionId) {
    return "stale_session";
  }

  if (
    !session.metadata ||
    session.metadata.paymentId !== payment._id.toString() ||
    session.metadata.bookingId !== payment.bookingId.toString()
  ) {
    return "reference_mismatch";
  }

  if (session.client_reference_id !== payment.bookingId.toString()) {
    return "reference_mismatch";
  }

  if (session.amount_total !== Math.round(payment.amount * 100)) {
    return "amount_mismatch";
  }

  if (session.currency !== "bdt") {
    return "currency_mismatch";
  }

  return null;
};

const markPaymentPaidFromSession = async (
  session: Stripe.Checkout.Session
) => {
  const payment = await findPaymentForSession(session);

  if (!payment) {
    console.error(
      `Stripe webhook: no active payment found for checkout session ${session.id}`
    );

    return { handled: false, reason: "payment_not_found" };
  }

  const invalid = validateSessionForPayment(session, payment);

  if (invalid) {
    console.error(
      `Stripe webhook: rejected checkout session ${session.id}: ${invalid}`
    );

    return { handled: false, reason: invalid };
  }

  if (session.payment_status !== "paid") {
    return { handled: false, reason: "session_not_paid" };
  }

  if (payment.status === "paid") {
    return { handled: true, status: "paid" as const, duplicate: true };
  }

  if (typeof session.payment_intent !== "string") {
    console.error(
      `Stripe webhook: rejected checkout session ${session.id}: payment_intent_missing`
    );

    return { handled: false, reason: "payment_intent_missing" };
  }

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
    const current = await PaymentRepository.findPaymentById(
      getPaymentId(payment).toString()
    );

    return {
      handled: true,
      status: current?.status ?? "unknown",
      duplicate: true,
    };
  }

  if (paid._id) {
    await ActivityService.logActivity({
      actorName: "Stripe Webhook",
      actorRole: "system",
      action: "PAYMENT_SUCCEEDED",
      entityType: "payment",
      entityId: paid._id,
      description:
        `Payment succeeded via Stripe webhook for booking ${paid.bookingId.toString()}`,
    });
  }

  return { handled: true, status: "paid" as const };
};

// 6. Handle Stripe Events
const handleStripeEvent = async (event: Stripe.Event) => {
  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;

    if (session.payment_status !== "paid") {
      return { handled: false, reason: "session_not_paid" };
    }

    return markPaymentPaidFromSession(session);
  }

  if (event.type === "checkout.session.expired") {
    const session = event.data.object as Stripe.Checkout.Session;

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
      return {
        handled: true,
        status: payment.status,
        duplicate: true,
      };
    }

    const failed = await PaymentRepository.transitionPaymentStatus(
      getPaymentId(payment).toString(),
      ["pending"],
      { status: "failed" }
    );

    if (!failed) {
      const current = await PaymentRepository.findPaymentById(
        getPaymentId(payment).toString()
      );

      return {
        handled: true,
        status: current?.status ?? "failed",
      };
    }

    if (failed._id) {
      await ActivityService.logActivity({
        actorName: "Stripe Webhook",
        actorRole: "system",
        action: "PAYMENT_FAILED",
        entityType: "payment",
        entityId: failed._id,
        description:
          `Payment session expired via Stripe webhook for booking ${failed.bookingId.toString()}`,
      });
    }

    return { handled: true, status: failed.status };
  }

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