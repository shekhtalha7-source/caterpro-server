
import { MongoServerError, ObjectId } from "mongodb";
import AppError from "../../errors/AppError.js";
import { ReviewRepository } from "./review.repository.js";
import type {
  CreateReviewInput,
  IReview,
  UpdateReviewInput,
} from "./review.interface.js";
import { BookingRepository } from "../booking/booking.repository.js";
import { PaymentRepository } from "../payment/payment.repository.js";
import { PackageService } from "../package/package.service.js";
import { ActivityService } from "../activity/activity.service.js";
import type { AuthUser } from "../../types/express.js";

// Rating must be a whole number between 1 and 5
const isValidRating = (value: unknown): value is 1 | 2 | 3 | 4 | 5 => {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 5
  );
};

// Comment must be a reasonable amount of text
const validateComment = (comment: unknown): string => {
  if (typeof comment !== "string" || !comment.trim()) {
    throw new AppError(400, "Comment is required");
  }

  if (comment.trim().length > 1000) {
    throw new AppError(400, "Comment must be 1000 characters or fewer");
  }

  return comment.trim();
};

// 1, Create Review (only the booking's customer, after completion + payment)
const createReview = async (
  customerId: string,
  input: CreateReviewInput,
  actor?: AuthUser
) => {
  // Validate booking id
  if (!input.bookingId || !ObjectId.isValid(input.bookingId)) {
    throw new AppError(400, "Invalid booking ID");
  }

  // The booking must exist and belong to this customer
  const booking = await BookingRepository.findBookingById(input.bookingId);

  if (!booking) {
    throw new AppError(404, "Booking not found");
  }

  if (booking.customerId !== customerId) {
    throw new AppError(403, "You can only review your own booking");
  }

  // Rule: booking must be completed
  if (booking.status !== "completed") {
    throw new AppError(
      400,
      "You can only review after the booking is completed"
    );
  }

  // Rule: booking must have a successful payment
  const payment = await PaymentRepository.findPaymentByBookingId(
    input.bookingId
  );

  if (!payment || payment.status !== "paid") {
    throw new AppError(
      400,
      "A successful payment is required before reviewing"
    );
  }

  // Rule: one review per booking
  const existingReview =
    await ReviewRepository.findReviewByBookingId(input.bookingId);

  if (existingReview) {
    throw new AppError(409, "This booking has already been reviewed");
  }

  // Validate rating and comment
  if (!isValidRating(input.rating)) {
    throw new AppError(400, "Rating must be a whole number between 1 and 5");
  }

  const comment = validateComment(input.comment);

  const now = new Date();

  const review: IReview = {
    bookingId: new ObjectId(input.bookingId),
    customerId,
    // Manager and package come from the booking, not from the request body
    managerId: booking.managerId,
    packageId: booking.packageId,
    rating: input.rating,
    comment,
    createdAt: now,
    updatedAt: now,
  };

  try {
    const result = await ReviewRepository.createReview(review);

    if (actor) {
      await ActivityService.logActivity({
        actorId: actor.id,
        actorRole: actor.role,
        action: "REVIEW_SUBMITTED",
        entityType: "review",
        entityId: result.insertedId,
        description: `Submitted review (${review.rating}/5) for booking ${review.bookingId.toString()}`,
      });
    }

    return { _id: result.insertedId, ...review };
  } catch (error) {
    // Duplicate key: another review already exists for this booking
    if (error instanceof MongoServerError && error.code === 11000) {
      throw new AppError(409, "This booking has already been reviewed");
    }

    throw error;
  }
};

// 2, Get My Reviews (customer sees only own reviews)
const getMyReviews = async (customerId: string) => {
  const reviews = await ReviewRepository.findReviewsByCustomer(customerId);

  return reviews;
};

// 3, Get Package Reviews by slug (public)
const getPackageReviews = async (slug: string) => {
  // Reuses the package slug lookup (normalizes and throws 404)
  const packageData = await PackageService.getPackageBySlug(slug);

  if (!packageData._id) {
    throw new AppError(500, "Package data is incomplete");
  }

  const reviews = await ReviewRepository.findReviewsByPackage(
    packageData._id.toString()
  );

  return reviews;
};

// 4, Get Manager Reviews (reviews of the manager's own packages)
const getManagerReviews = async (managerId: string) => {
  const reviews = await ReviewRepository.findReviewsByManager(managerId);

  return reviews;
};

// 5, Get Review By ID (owner, package manager or admin)
const getReviewById = async (id: string, user: AuthUser) => {
  if (!ObjectId.isValid(id)) {
    throw new AppError(400, "Invalid review ID");
  }

  const review = await ReviewRepository.findReviewById(id);

  if (!review) {
    throw new AppError(404, "Review not found");
  }

  const isOwner = review.customerId === user.id;
  const isPackageManager = review.managerId === user.id;
  const isAdmin = user.role === "admin";

  if (!isAdmin && !isOwner && !isPackageManager) {
    throw new AppError(403, "You are not allowed to view this review");
  }

  return review;
};

// 6, Update Review (only the review's owner or an admin)
const updateReview = async (
  id: string,
  user: AuthUser,
  input: UpdateReviewInput
) => {
  if (!ObjectId.isValid(id)) {
    throw new AppError(400, "Invalid review ID");
  }

  const review = await ReviewRepository.findReviewById(id);

  if (!review) {
    throw new AppError(404, "Review not found");
  }

  if (user.role !== "admin" && review.customerId !== user.id) {
    throw new AppError(403, "You can only update your own review");
  }

  // Build the update from the fields that were sent
  const updates: Partial<IReview> = {};

  if (input.rating !== undefined) {
    if (!isValidRating(input.rating)) {
      throw new AppError(
        400,
        "Rating must be a whole number between 1 and 5"
      );
    }

    updates.rating = input.rating;
  }

  if (input.comment !== undefined) {
    updates.comment = validateComment(input.comment);
  }

  if (Object.keys(updates).length === 0) {
    throw new AppError(400, "Nothing to update");
  }

  const updatedReview = await ReviewRepository.updateReview(id, updates);

  if (!updatedReview) {
    throw new AppError(404, "Review not found");
  }

  return updatedReview;
};

// 7, Delete Review (only the review's owner or an admin)
const deleteReview = async (id: string, user: AuthUser) => {
  if (!ObjectId.isValid(id)) {
    throw new AppError(400, "Invalid review ID");
  }

  const review = await ReviewRepository.findReviewById(id);

  if (!review) {
    throw new AppError(404, "Review not found");
  }

  if (user.role !== "admin" && review.customerId !== user.id) {
    throw new AppError(403, "You can only delete your own review");
  }

  const result = await ReviewRepository.deleteReview(id);

  if (result.deletedCount === 0) {
    throw new AppError(404, "Review not found");
  }

  return result;
};

export const ReviewService = {
  createReview,
  getMyReviews,
  getPackageReviews,
  getManagerReviews,
  getReviewById,
  updateReview,
  deleteReview,
};
