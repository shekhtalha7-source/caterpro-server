
import { connectDB } from "../../config/mongodb.js";
import { COLLECTIONS } from "../../config/collections.js";
import type { IPackage } from "./package.interface.js";

const getPackageCollection = async () => {
  const db = await connectDB();

  return db.collection<IPackage>(COLLECTIONS.PACKAGES);
};
// Find All Packages

const findAllPackages = async () => {
  const collection = await getPackageCollection();

  return collection.find({}).toArray();
};
// Find Available Packages


const findAvailablePackages = async () => {
  const collection = await getPackageCollection();

  return collection.find({ isAvailable: true }).toArray();
};

