import { ObjectId } from "mongodb";
import { connectDB } from "../../config/mongodb.js";
import { COLLECTIONS } from "../../config/collections.js";
import type { IFavorite } from "./favorite.interface.js";

// Get Favorites Collection
const getFavoriteCollection = async () => {
  const db = await connectDB();

  return db.collection<IFavorite>(COLLECTIONS.FAVORITES);
};

// Add Favorite
const addFavorite = async (
  customerId: string,
  packageId: string
) => {
  const collection = await getFavoriteCollection();

  return collection.insertOne({
    customerId,
    packageId: new ObjectId(packageId),
    createdAt: new Date(),
  });
};

// Find Customer Favorites
const findFavoritesByCustomer = async (customerId: string) => {
  const collection = await getFavoriteCollection();

  return collection
    .find({ customerId })
    .sort({ createdAt: -1 })
    .toArray();
};

// Find Existing Favorite
const findFavorite = async (
  customerId: string,
  packageId: string
) => {
  const collection = await getFavoriteCollection();

  return collection.findOne({
    customerId,
    packageId: new ObjectId(packageId),
  });
};

// Remove Favorite
const removeFavorite = async (
  customerId: string,
  packageId: string
) => {
  const collection = await getFavoriteCollection();

  return collection.deleteOne({
    customerId,
    packageId: new ObjectId(packageId),
  });
};

// Export Repository
export const FavoriteRepository = {
  getCollection: getFavoriteCollection,
  addFavorite,
  findFavoritesByCustomer,
  findFavorite,
  removeFavorite,
};