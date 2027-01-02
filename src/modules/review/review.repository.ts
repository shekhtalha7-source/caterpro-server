import { ObjectId } from "mongodb";
import { connectDB } from "../../config/mongodb.js";
import { COLLECTIONS } from "../../config/collections.js";
import type { IReview } from "./review.interface.js";

export interface HomepageReview {
  _id: ObjectId;
  rating: 1 | 2 | 3 | 4 | 5;
  comment: string;
  createdAt: Date;
  customerName: string;
  packageName: string;
}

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

// Find Review By Booking
const findReviewByBookingId = async (bookingId: string) => {
  const collection = await getReviewCollection();

  return collection.findOne({ bookingId: new ObjectId(bookingId) });
};

// Find Reviews By Customer
const findReviewsByCustomer = async (customerId: string) => {
  const collection = await getReviewCollection();

  return collection
    .find({ customerId })
    .sort({ createdAt: -1 })
    .toArray();
};

// Find Reviews By Package
const findReviewsByPackage = async (packageId: string) => {
  const collection = await getReviewCollection();

  return collection
    .find({ packageId: new ObjectId(packageId) })
    .sort({ createdAt: -1 })
    .toArray();
};

// Find Reviews By Manager
const findReviewsByManager = async (managerId: string) => {
  const collection = await getReviewCollection();

  return collection
    .find({ managerId })
    .sort({ createdAt: -1 })
    .toArray();
};

// Get Latest Reviews For Homepage
const findLatestReviews = async (limit: number) => {
  const collection = await getReviewCollection();

  const safeLimit = Math.max(1, Math.min(Math.floor(limit) || 6, 20));

  return collection
    .aggregate<HomepageReview>([
      // Latest reviews first
      {
        $sort: { createdAt: -1 },
      },

      // Limit the number of reviews
      {
        $limit: safeLimit,
      },

      // Find customer information
      {
        $lookup: {
          from: COLLECTIONS.USERS,
          let: { customerId: "$customerId" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $or: [
                    { $eq: ["$id", "$$customerId"] },
                    {
                      $eq: [
                        { $toString: "$_id" },
                        "$$customerId",
                      ],
                    },
                  ],
                },
              },
            },
            {
              $project: {
                _id: 0,
                name: 1,
              },
            },
            { $limit: 1 },
          ],
          as: "customer",
        },
      },

      // Find package information
      {
        $lookup: {
          from: COLLECTIONS.PACKAGES,
          localField: "packageId",
          foreignField: "_id",
          as: "package",
        },
      },

      // Prepare homepage review data
      {
        $project: {
          _id: 1,
          rating: 1,
          comment: 1,
          createdAt: 1,
          customerName: {
            $ifNull: [
              { $arrayElemAt: ["$customer.name", 0] },
              "Customer",
            ],
          },
          packageName: {
            $ifNull: [
              { $arrayElemAt: ["$package.name", 0] },
              "Catering Package",
            ],
          },
        },
      },
    ])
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
  findLatestReviews,
  updateReview,
  deleteReview,
};