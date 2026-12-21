
import type { Db } from "mongodb";
import { COLLECTIONS } from "./collections.js";

export const createDatabaseIndexes = async (
  db: Db
): Promise<void> => {
  // Category Indexes
  await db.collection(COLLECTIONS.CATEGORIES).createIndex(
    { slug: 1 },
    { unique: true }
  );

  // Package Indexes
  await db.collection(COLLECTIONS.PACKAGES).createIndex({
    categoryId: 1,
  });

  await db.collection(COLLECTIONS.PACKAGES).createIndex({
    managerId: 1,
  });

  // Booking Indexes
  await db.collection(COLLECTIONS.BOOKINGS).createIndex({
    customerId: 1,
    createdAt: -1,
  });

  await db.collection(COLLECTIONS.BOOKINGS).createIndex({
    managerId: 1,
    status: 1,
    eventDate: 1,
  });

  // Payment Indexes
  await db.collection(COLLECTIONS.PAYMENTS).createIndex(
    { bookingId: 1 },
    { unique: true }
  );

  await db.collection(COLLECTIONS.PAYMENTS).createIndex(
    { transactionId: 1 },
    { unique: true, sparse: true }
  );

  // Review Indexes
  await db.collection(COLLECTIONS.REVIEWS).createIndex(
    { bookingId: 1 },
    { unique: true }
  );

  console.log("MongoDB indexes created successfully!");
};
