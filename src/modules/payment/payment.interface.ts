
import type { ObjectId } from "mongodb";

// Payment Status
export type PaymentStatus =
  | "pending"
  | "paid"
  | "failed"
  | "refunded";

// Payment Gateway
export type PaymentGateway = "sslcommerz" | "stripe";

// Payment Interface
export interface IPayment {
  _id?: ObjectId;

  // Related Booking and Customer
  bookingId: ObjectId;
  customerId: string;

  // Payment Information
  amount: number;
  currency: "BDT";

  // Transaction Information
  transactionId?: string;
  gateway: PaymentGateway;

  // Stripe Checkout Session id (cs_...) - set only for stripe payments.
  // Used to correlate webhook events with this payment record.
  stripeSessionId?: string;

  // Payment Status
  status: PaymentStatus;

  // Payment Date
  paidAt?: Date;

  createdAt: Date;
  updatedAt: Date;
}

// Data the customer sends to start a payment
export interface InitiatePaymentInput {
  bookingId: string;
  gateway?: PaymentGateway;
}

// Data sent back after the gateway redirect
// (val_id for SSLCommerz, Checkout Session id for Stripe)
export interface VerifyPaymentInput {
  paymentId: string;
  referenceId?: string;
}
