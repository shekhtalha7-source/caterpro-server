
import { ObjectId } from "mongodb";
import { connectDB } from "../../config/mongodb.js";
import { COLLECTIONS } from "../../config/collections.js";
import type { BookingStatus, IBooking } from "./booking.interface.js";

const getBookingCollection = async () => {
  const db = await connectDB();

  return db.collection<IBooking>(COLLECTIONS.BOOKINGS);
};

// Create Booking
const createBooking = async (payload: IBooking) => {
  const collection = await getBookingCollection();

  return collection.insertOne(payload);
};

// Find Booking By ID
const findBookingById = async (id: string) => {
  const collection = await getBookingCollection();

  return collection.findOne({ _id: new ObjectId(id) });
};

// Find Bookings By Customer (newest first)
const findBookingsByCustomer = async (customerId: string) => {
  const collection = await getBookingCollection();

  return collection
    .find({ customerId })
    .sort({ createdAt: -1 })
    .toArray();
};

// Find Bookings By Manager (newest first)
const findBookingsByManager = async (managerId: string) => {
  const collection = await getBookingCollection();

  return collection
    .find({ managerId })
    .sort({ createdAt: -1 })
    .toArray();
};

// Find All Bookings (admin)
const findAllBookings = async () => {
  const collection = await getBookingCollection();

  return collection.find({}).sort({ createdAt: -1 }).toArray();
};

// Update Booking Status - ATOMIC conditional update.
// The filter requires the status to still be the one the caller just
// checked, so two concurrent updates can never both succeed (no lost
// updates / TOCTOU). Returns null when the status no longer matches.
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

export const BookingRepository = {
  getCollection: getBookingCollection,
  createBooking,
  findBookingById,
  findBookingsByCustomer,
  findBookingsByManager,
  findAllBookings,
  updateBookingStatus,
};
