
import { ObjectId } from "mongodb";
import { connectDB } from "../../config/mongodb.js";
import { COLLECTIONS } from "../../config/collections.js";
import type { IPayment, PaymentStatus } from "./payment.interface.js";

const getPaymentCollection = async () => {
  const db = await connectDB();

  return db.collection<IPayment>(COLLECTIONS.PAYMENTS);
};

// Create Payment
const createPayment = async (payload: IPayment) => {
  const collection = await getPaymentCollection();

  return collection.insertOne(payload);
};

// Find Payment By ID
const findPaymentById = async (id: string) => {
  const collection = await getPaymentCollection();

  return collection.findOne({ _id: new ObjectId(id) });
};

// Find Payment By Booking (there is only one payment per booking)
const findPaymentByBookingId = async (bookingId: string) => {
  const collection = await getPaymentCollection();

  return collection.findOne({ bookingId: new ObjectId(bookingId) });
};

// Find Payments By Customer (newest first)
const findPaymentsByCustomer = async (customerId: string) => {
  const collection = await getPaymentCollection();

  return collection
    .find({ customerId })
    .sort({ createdAt: -1 })
    .toArray();
};

// Find Payment By Stripe Checkout Session id (webhook correlation)
const findPaymentByStripeSessionId = async (sessionId: string) => {
  const collection = await getPaymentCollection();

  return collection.findOne({ stripeSessionId: sessionId });
};

// Atomically move a payment between statuses.
// The status filter makes this the duplicate-protection mechanism:
// if the current status is not in allowedFrom (e.g. a webhook was
// delivered twice, or verify + webhook raced), nothing is updated and
// null is returned - callers treat that as a safe no-op.
const transitionPaymentStatus = async (
  id: string,
  allowedFrom: PaymentStatus[],
  payload: Partial<IPayment>
) => {
  const collection = await getPaymentCollection();

  return collection.findOneAndUpdate(
    { _id: new ObjectId(id), status: { $in: allowedFrom } },
    { $set: { ...payload, updatedAt: new Date() } },
    { returnDocument: "after" }
  );
};

// Update Payment
const updatePayment = async (id: string, payload: Partial<IPayment>) => {
  const collection = await getPaymentCollection();

  return collection.findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set: { ...payload, updatedAt: new Date() } },
    { returnDocument: "after" }
  );
};

export const PaymentRepository = {
  getCollection: getPaymentCollection,
  createPayment,
  findPaymentById,
  findPaymentByBookingId,
  findPaymentsByCustomer,
  findPaymentByStripeSessionId,
  transitionPaymentStatus,
  updatePayment,
};
