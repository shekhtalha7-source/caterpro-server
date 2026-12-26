
import { ObjectId } from "mongodb";
import { connectDB } from "../../config/mongodb.js";
import { COLLECTIONS } from "../../config/collections.js";
import type { BookingStatus, IBooking } from "./booking.interface.js";

const getBookingCollection = async () => {
  const db = await connectDB();
  return db.collection<IBooking>(COLLECTIONS.BOOKINGS);
};

const createBooking = async (payload: IBooking) => {
  const collection = await getBookingCollection();
  return collection.insertOne(payload);
};

const findBookingById = async (id: string) => {
  const collection = await getBookingCollection();
  return collection.findOne({ _id: new ObjectId(id) });
};

const findBookingsByCustomer = async (customerId: string) => {
  const collection = await getBookingCollection();
  return collection.find({ customerId }).sort({ createdAt: -1 }).toArray();
};

const findBookingsByManager = async (managerId: string) => {
  const collection = await getBookingCollection();
  return collection.find({ managerId }).sort({ createdAt: -1 }).toArray();
};

const findAllBookings = async () => {
  const collection = await getBookingCollection();
  return collection.find({}).sort({ createdAt: -1 }).toArray();
};

// Existing: Admin booking status update
const updateBookingStatus = async (
  id: string,
  expectedStatus: BookingStatus,
  newStatus: BookingStatus
) => {
  const collection = await getBookingCollection();

  return collection.findOneAndUpdate(
    { _id: new ObjectId(id), status: expectedStatus },
    { $set: { status: newStatus, updatedAt: new Date() } },
    { returnDocument: "after" }
  );
};

// NEW: Manager can update only their own pending booking
const updateManagerBookingStatus = async (
  id: string,
  managerId: string,
  newStatus: "confirmed" | "rejected"
) => {
  const collection = await getBookingCollection();

  return collection.findOneAndUpdate(
    {
      _id: new ObjectId(id),
      managerId,
      status: "pending",
    },
    {
      $set: {
        status: newStatus,
        updatedAt: new Date(),
      },
    },
    { returnDocument: "after" }
  );
};

const cancelCustomerBooking = async (id: string, customerId: string) => {
  const collection = await getBookingCollection();

  return collection.findOneAndUpdate(
    { _id: new ObjectId(id), customerId, status: "pending" },
    { $set: { status: "cancelled", updatedAt: new Date() } },
    { returnDocument: "after" }
  );
};

export const BookingRepository = {
  getCollection: getBookingCollection,
  createBooking,
  findBookingById,
  findBookingsByCustomer,
  findBookingsByManager,
  findAllBookings,
  updateBookingStatus,
  updateManagerBookingStatus, // NEW
  cancelCustomerBooking,
};
