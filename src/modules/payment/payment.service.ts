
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

interface GatewaySession {
  url: string;
  sessionId?: string;
}

const getPaymentId = (payment: IPayment): ObjectId => {
  if (!payment._id) {
    throw new AppError(500, "Payment data is incomplete");
  }

  return payment._id;
};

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
// Gateway calls
// ---------------------------------------------------------------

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

const createStripeSession = async (
  payment: IPayment
): Promise<GatewaySession> => {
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
    success_url: `${env.CLIENT_URL}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${env.CLIENT_URL}/payment/cancel`,
    client_reference_id: payment.bookingId.toString(),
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

    if (data.status === "VALID") {
      if (data.tran_id && data.tran_id !== paymentIdStr) {
        throw new AppError(
          402,
          "Payment reference does not match this payment"
        );
      }

      if (
        data.amount !== undefined &&
        data.amount !== "" &&
        !Number.isNaN(Number(data.amount)) &&
        Math.abs(Number(data.amount) - payment.amount) > 0.01
      ) {
        throw new AppError(402, "Payment amount does not match this payment");
      }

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
      `Stripe verification failed: ${error instanceof Error ? error.message : "unknown error"}`
    );
  }

  if (session.id !== payment.stripeSessionId) {
    throw new AppError(402, "Payment reference does not match this payment");
  }

  if (
    !session.metadata ||
    session.metadata.paymentId !== paymentIdStr ||
    session.metadata.bookingId !== payment.bookingId.toString()
  ) {
    throw new AppError(402, "Payment reference does not match this payment");
  }

  if (session.amount_total !== Math.round(payment.amount * 100)) {
    throw new AppError(402, "Payment amount does not match this payment");
  }

  if (session.currency !== "bdt") {
    throw new AppError(402, "Payment currency does not match this payment");
  }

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

const initiatePayment = async (
  customerId: string,
  input: InitiatePaymentInput
) => {
  if (!input.bookingId || !ObjectId.isValid(input.bookingId)) {
    throw new AppError(400, "Invalid booking ID");
  }

  const booking = await BookingRepository.findBookingById(input.bookingId);

  if (!booking) {
    throw new AppError(404, "Booking not found");
  }

  if (booking.customerId !== customerId) {
    throw new AppError(403, "You can only pay for your own booking");
  }

  if (booking.status !== "completed") {
    throw new AppError(
      400,
      "Payment is only allowed after the booking is completed"
    );
  }

  const gateway: PaymentGateway = input.gateway ?? "sslcommerz";

  if (gateway !== "sslcommerz" && gateway !== "stripe") {
    throw new AppError(400, "Invalid payment gateway");
  }

  const configError = getGatewayConfigError(gateway);

  if (configError) {
    throw new AppError(503, configError);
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
    const reused = await PaymentRepository.transitionPaymentStatus(
      getPaymentId(existingPayment).toString(),
      ["pending", "failed"],
      { status: "pending", gateway, amount }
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
      payment = { _id: result.insertedId, ...newPayment };
    } catch (error) {
      if (error instanceof MongoServerError && error.code === 11000) {
        throw new AppError(409, "A payment already exists for this booking");
      }

      throw error;
    }
  }

  // Create gateway session and log failure if session creation fails
  let session: GatewaySession;

  try {
    session = await createGatewaySession(
      payment,
      getPaymentId(payment).toString()
    );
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
        description: `Payment gateway session creation failed via ${payment.gateway} for booking ${failedPayment.bookingId.toString()}`,
      });
    }

    if (error instanceof AppError) {
      throw error;
    }

    throw new AppError(502, "Could not create payment session");
  }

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
};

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
    const failed = await PaymentRepository.transitionPaymentStatus(
      paymentId,
      ["pending"],
      { status: "failed" }
    );

    if (failed?._id) {
      await ActivityService.logActivity({
        actorId: user.id,
        actorRole: user.role,
        action: "PAYMENT_FAILED",
        entityType: "payment",
        entityId: failed._id,
        description: `Payment failed for booking ${failed.bookingId.toString()}`,
      });
    }

    return failed ?? payment;
  }

  const configError = getGatewayConfigError(payment.gateway);

  if (configError) {
    throw new AppError(503, configError);
  }

  let verification: GatewayVerification;

  try {
    verification = await verifyWithGateway(payment, referenceId);
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    throw new AppError(502, "Could not connect to the payment gateway");
  }

  if (!verification.verified) {
    const failed = await PaymentRepository.transitionPaymentStatus(
      paymentId,
      ["pending"],
      { status: "failed" }
    );

    if (failed?._id) {
      await ActivityService.logActivity({
        actorId: user.id,
        actorRole: user.role,
        action: "PAYMENT_FAILED",
        entityType: "payment",
        entityId: failed._id,
        description: `Payment verification failed for booking ${failed.bookingId.toString()}`,
      });
    }

    throw new AppError(402, "Payment verification failed");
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
        description: `Payment succeeded for booking ${updatedPayment.bookingId.toString()}`,
      });
    }

    return updatedPayment;
  }

  const current = await PaymentRepository.findPaymentById(paymentId);

  if (!current) {
    throw new AppError(404, "Payment not found");
  }

  return current;
};

const getMyPayments = async (customerId: string) => {
  return PaymentRepository.findPaymentsByCustomer(customerId);
};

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

  if (
    session.client_reference_id &&
    session.client_reference_id !== payment.bookingId.toString()
  ) {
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
    return { handled: true, status: "paid" as const, duplicate: true };
  }

  if (paid._id) {
    await ActivityService.logActivity({
      actorName: "Stripe Webhook",
      actorRole: "system",
      action: "PAYMENT_SUCCEEDED",
      entityType: "payment",
      entityId: paid._id,
      description: `Payment succeeded via Stripe webhook for booking ${paid.bookingId.toString()}`,
    });
  }

  return { handled: true, status: "paid" as const };
};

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
      return { handled: true, status: payment.status, duplicate: true };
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

      return { handled: true, status: current?.status ?? "failed" };
    }

    if (failed._id) {
      await ActivityService.logActivity({
        actorName: "Stripe Webhook",
        actorRole: "system",
        action: "PAYMENT_FAILED",
        entityType: "payment",
        entityId: failed._id,
        description: `Payment session expired via Stripe webhook for booking ${failed.bookingId.toString()}`,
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
