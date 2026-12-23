
import type { ObjectId } from "mongodb";

// Review Interface
export interface IReview {
  _id?: ObjectId;

  // Related Information
  bookingId: ObjectId;
  customerId: string;
  managerId: string;
  packageId: ObjectId;

  // Review Information
  rating: 1 | 2 | 3 | 4 | 5;
  comment: string;

  // Timestamps
  createdAt: Date;
  updatedAt: Date;
}

// Data the customer sends to create a review
export interface CreateReviewInput {
  bookingId: string;
  rating: number;
  comment: string;
}

// Data the customer sends to update a review (both fields optional)
export interface UpdateReviewInput {
  rating?: number;
  comment?: string;
}
