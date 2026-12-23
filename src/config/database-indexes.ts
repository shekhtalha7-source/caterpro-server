
import type { Db } from "mongodb";
import { COLLECTIONS } from "./collections.js";

export const createDatabaseIndexes = async (
  db: Db
): Promise<void> => {
  // User Indexes (email must be unique)
  await db.collection(COLLECTIONS.USERS).createIndex(
    { email: 1 },
    { unique: true }
  );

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

  // Slug is the public identifier used by every package read/update/
  // delete path (and by booking creation). NON-unique on purpose: a
  // unique index would fail to build (and prevent startup) if the
  // production database already contains duplicate slugs - duplicate
  // creation is rejected in the service instead. Recommended follow-up:
  // clean any duplicates, then upgrade this index to unique.
  await db.collection(COLLECTIONS.PACKAGES).createIndex({
    slug: 1,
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

  // Stripe Checkout Session id (webhook correlation) - sparse so
  // SSLCommerz payments without the field are unaffected
  await db.collection(COLLECTIONS.PAYMENTS).createIndex(
    { stripeSessionId: 1 },
    { unique: true, sparse: true }
  );

  // Review Indexes
  // One review per booking
  await db.collection(COLLECTIONS.REVIEWS).createIndex(
    { bookingId: 1 },
    { unique: true }
  );

  // Fast lookups for package and manager reviews
  await db.collection(COLLECTIONS.REVIEWS).createIndex({
    packageId: 1,
  });

  await db.collection(COLLECTIONS.REVIEWS).createIndex({
    managerId: 1,
  });

  console.log("MongoDB indexes created successfully!");
};
