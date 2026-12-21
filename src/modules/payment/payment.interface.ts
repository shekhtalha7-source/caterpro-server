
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

  // Payment Status
  status: PaymentStatus;

  // Payment Date
  paidAt?: Date;

  createdAt: Date;
  updatedAt: Date;
}
