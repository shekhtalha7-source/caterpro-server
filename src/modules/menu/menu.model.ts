import { connectDB } from "../../config/mongodb.js";
import { COLLECTIONS } from "../../config/collections.js";
import type { IMenu } from "./menu.interface.js";

// Typed MongoDB collection accessor for menus
export const getMenuCollection = async () => {
  const db = await connectDB();

  return db.collection<IMenu>(COLLECTIONS.MENUS);
};
