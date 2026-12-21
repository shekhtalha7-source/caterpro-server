
import { connectDB } from "../../config/mongodb.js";
import { COLLECTIONS } from "../../config/collections.js";
import type { IPackage } from "./package.interface.js";

const getPackageCollection = async () => {
  const db = await connectDB();

  return db.collection<IPackage>(COLLECTIONS.PACKAGES);
};
