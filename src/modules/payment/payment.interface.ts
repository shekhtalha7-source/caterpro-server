import type { ObjectId } from "mongodb";

// UPDATED: Stripe is the only supported payment gateway
export type PaymentGateway = "stripe";

export type PaymentStatus =
  | "pending"
  | "paid"
  | "failed"
  | "refunded";

export interface IPayment {
  _id?: ObjectId;
  bookingId: ObjectId;
  customerId: string;
  amount: number;
  currency: "BDT";
  transactionId?: string;

  // UPDATED: Stripe only
  gateway: PaymentGateway;

  // Stripe Checkout Session ID
  stripeSessionId?: string;

  status: PaymentStatus;
  paidAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

// UPDATED: No gateway selection needed
export interface InitiatePaymentInput {
  bookingId: string;
}

export interface VerifyPaymentInput {
  paymentId: string;
  referenceId: string;
}