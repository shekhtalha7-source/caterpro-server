import type { ObjectId } from "mongodb";

// NEW: Favorite document structure
export interface IFavorite {
  _id?: ObjectId;
  customerId: string;
  packageId: ObjectId;
  createdAt: Date;
}