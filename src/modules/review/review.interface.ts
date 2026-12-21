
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
