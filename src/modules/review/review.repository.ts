
import { ObjectId } from "mongodb";
import { connectDB } from "../../config/mongodb.js";
import { COLLECTIONS } from "../../config/collections.js";
import type { IReview } from "./review.interface.js";

const getReviewCollection = async () => {
  const db = await connectDB();

  return db.collection<IReview>(COLLECTIONS.REVIEWS);
};

// Create Review
const createReview = async (payload: IReview) => {
  const collection = await getReviewCollection();

  return collection.insertOne(payload);
};

// Find Review By ID
const findReviewById = async (id: string) => {
  const collection = await getReviewCollection();

  return collection.findOne({ _id: new ObjectId(id) });
};

// Find Review By Booking (one review per booking)
const findReviewByBookingId = async (bookingId: string) => {
  const collection = await getReviewCollection();

  return collection.findOne({ bookingId: new ObjectId(bookingId) });
};

// Find Reviews By Customer (newest first)
const findReviewsByCustomer = async (customerId: string) => {
  const collection = await getReviewCollection();

  return collection
    .find({ customerId })
    .sort({ createdAt: -1 })
    .toArray();
};

// Find Reviews By Package (newest first)
const findReviewsByPackage = async (packageId: string) => {
  const collection = await getReviewCollection();

  return collection
    .find({ packageId: new ObjectId(packageId) })
    .sort({ createdAt: -1 })
    .toArray();
};

// Find Reviews By Manager (newest first)
const findReviewsByManager = async (managerId: string) => {
  const collection = await getReviewCollection();

  return collection
    .find({ managerId })
    .sort({ createdAt: -1 })
    .toArray();
};

// Update Review
const updateReview = async (id: string, payload: Partial<IReview>) => {
  const collection = await getReviewCollection();

  return collection.findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set: { ...payload, updatedAt: new Date() } },
    { returnDocument: "after" }
  );
};

// Delete Review
const deleteReview = async (id: string) => {
  const collection = await getReviewCollection();

  return collection.deleteOne({ _id: new ObjectId(id) });
};

export const ReviewRepository = {
  getCollection: getReviewCollection,
  createReview,
  findReviewById,
  findReviewByBookingId,
  findReviewsByCustomer,
  findReviewsByPackage,
  findReviewsByManager,
  updateReview,
  deleteReview,
};
