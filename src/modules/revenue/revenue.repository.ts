import { ObjectId } from "mongodb";
import type { Document } from "mongodb";
import { connectDB } from "../../config/mongodb.js";
import { COLLECTIONS } from "../../config/collections.js";
import type { IBooking } from "../booking/booking.interface.js";
import type { IPayment } from "../payment/payment.interface.js";
import type { IUser } from "../user/user.interface.js";
import type { RevenueDateRange } from "./revenue.interface.js";

// Shape produced by the payments aggregation (one doc per manager id,
// _id is null when the payment could not be joined to a booking).
export interface ManagerPaymentTotals {
  _id: string | null;
  successfulPayments: number;
  grossPaidRevenue: number;
  refundAmount: number;
}

// Shape produced by the bookings aggregation (one doc per manager id).
export interface ManagerBookingTotals {
  _id: string | null;
  totalBookings: number;
}

const getPaymentsCollection = async () => {
  const db = await connectDB();

  return db.collection<IPayment>(COLLECTIONS.PAYMENTS);
};

const getBookingsCollection = async () => {
  const db = await connectDB();

  return db.collection<IBooking>(COLLECTIONS.BOOKINGS);
};

const getUsersCollection = async () => {
  const db = await connectDB();

  return db.collection<IUser>(COLLECTIONS.USERS);
};

// ---------------------------------------------------------------
// Date range helpers
// ---------------------------------------------------------------

// Payments are filtered by the moment money moved: paidAt when known,
// otherwise createdAt (older or manually fixed records).
const buildPaymentDateMatch = (
  range: RevenueDateRange
): Document => {
  if (!range.startDate && !range.endDate) {
    return {};
  }

  const paidAtExpression = { $ifNull: ["$paidAt", "$createdAt"] };
  const conditions: Document[] = [];

  if (range.startDate) {
    conditions.push({ $gte: [paidAtExpression, range.startDate] });
  }

  if (range.endDate) {
    conditions.push({ $lte: [paidAtExpression, range.endDate] });
  }

  return { $expr: { $and: conditions } };
};

// Bookings are filtered by when the booking was created.
const buildBookingDateMatch = (
  range: RevenueDateRange
): Document => {
  const match: Document = {};

  if (range.startDate || range.endDate) {
    const createdAtConditions: Document[] = [];

    if (range.startDate) {
      createdAtConditions.push({ $gte: ["$createdAt", range.startDate] });
    }

    if (range.endDate) {
      createdAtConditions.push({ $lte: ["$createdAt", range.endDate] });
    }

    match.$expr = { $and: createdAtConditions };
  }

  return match;
};

// Shared lookup: attach the booking that owns each payment.
// preserveNullAndEmptyArrays keeps orphan payments (booking deleted)
// so they surface in the "unattributed" bucket instead of vanishing.
const bookingLookupStage: Document = {
  $lookup: {
    from: COLLECTIONS.BOOKINGS,
    localField: "bookingId",
    foreignField: "_id",
    as: "bookingDoc",
  },
};

const bookingUnwindStage: Document = {
  $unwind: {
    path: "$bookingDoc",
    preserveNullAndEmptyArrays: true,
  },
};

// ---------------------------------------------------------------
// Aggregations
// ---------------------------------------------------------------

// Sum successful payments per booking.managerId.
// Only "paid" and "refunded" count (a refunded payment WAS collected,
// so it stays in gross and its amount is reported as refund).
// Unique index on payments.bookingId guarantees one payment per
// booking, so nothing can be double counted.
const aggregatePaymentTotalsByManager = async (
  range: RevenueDateRange
): Promise<ManagerPaymentTotals[]> => {
  const collection = await getPaymentsCollection();

  const pipeline: Document[] = [
    {
      $match: {
        status: { $in: ["paid", "refunded"] },
        ...buildPaymentDateMatch(range),
      },
    },
    bookingLookupStage,
    bookingUnwindStage,
    {
      $addFields: {
        attributedManagerId: { $ifNull: ["$bookingDoc.managerId", null] },
      },
    },
    {
      $group: {
        _id: "$attributedManagerId",
        successfulPayments: { $sum: 1 },
        grossPaidRevenue: { $sum: "$amount" },
        refundAmount: {
          $sum: {
            $cond: [{ $eq: ["$status", "refunded"] }, "$amount", 0],
          },
        },
      },
    },
  ];

  return collection
    .aggregate<ManagerPaymentTotals>(pipeline)
    .toArray();
};

// Count bookings per managerId inside the date range.
const aggregateBookingTotalsByManager = async (
  range: RevenueDateRange
): Promise<ManagerBookingTotals[]> => {
  const collection = await getBookingsCollection();

  const pipeline: Document[] = [
    { $match: buildBookingDateMatch(range) },
    {
      $group: {
        _id: { $ifNull: ["$managerId", null] },
        totalBookings: { $sum: 1 },
      },
    },
  ];

  return collection
    .aggregate<ManagerBookingTotals>(pipeline)
    .toArray();
};

// Successful payments for one specific manager, newest first.
// Used by the individual manager detail view.
const findManagerPayments = async (
  managerId: string,
  range: RevenueDateRange,
  limit = 200
): Promise<
  Array<{
    bookingId: ObjectId;
    amount: number;
    currency: string;
    status: IPayment["status"];
    paidAt: Date | null;
    createdAt: Date;
  }>
> => {
  const collection = await getPaymentsCollection();

  const pipeline: Document[] = [
    {
      $match: {
        status: { $in: ["paid", "refunded"] },
        ...buildPaymentDateMatch(range),
      },
    },
    bookingLookupStage,
    bookingUnwindStage,
    { $match: { "bookingDoc.managerId": managerId } },
    {
      $project: {
        _id: 0,
        bookingId: 1,
        amount: 1,
        currency: 1,
        status: 1,
        paidAt: 1,
        createdAt: 1,
      },
    },
    {
      $sort: { paidAt: -1, createdAt: -1 },
    },
    { $limit: limit },
  ];

  return collection.aggregate(pipeline).toArray() as Promise<
    Array<{
      bookingId: ObjectId;
      amount: number;
      currency: string;
      status: IPayment["status"];
      paidAt: Date | null;
      createdAt: Date;
    }>
  >;
};

// ---------------------------------------------------------------
// Manager lookups (safe projection - never passwordHash or tokens)
// ---------------------------------------------------------------

const findManagerProfiles = async (): Promise<
  Array<Pick<IUser, "_id" | "name" | "email">>
> => {
  const users = await getUsersCollection();

  return users
    .find(
      { role: "cateringManager" },
      { projection: { name: 1, email: 1 } }
    )
    .toArray() as Promise<
    Array<Pick<IUser, "_id" | "name" | "email">>
  >;
};

const findManagerProfile = async (
  managerId: string
): Promise<Pick<IUser, "_id" | "name" | "email"> | null> => {
  const users = await getUsersCollection();

  return users.findOne(
    { _id: new ObjectId(managerId), role: "cateringManager" },
    { projection: { name: 1, email: 1 } }
  ) as Promise<Pick<IUser, "_id" | "name" | "email"> | null>;
};

export const RevenueRepository = {
  aggregatePaymentTotalsByManager,
  aggregateBookingTotalsByManager,
  findManagerPayments,
  findManagerProfiles,
  findManagerProfile,
};
