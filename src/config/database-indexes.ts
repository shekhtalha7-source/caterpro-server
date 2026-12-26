
import type { Db } from "mongodb";
import { COLLECTIONS } from "./collections.js";

export const createDatabaseIndexes = async (
  db: Db
): Promise<void> => {
  // User Indexes
  const users = db.collection(COLLECTIONS.USERS);

  await users.createIndex(
    { email: 1 },
    { unique: true }
  );

  // Email change token hash
  // Keep existing sparse index configuration.
  await users.createIndex(
    { emailChangeTokenHash: 1 },
    {
      unique: true,
      sparse: true,
    }
  );

  // Category Indexes
  await db.collection(COLLECTIONS.CATEGORIES).createIndex(
    { slug: 1 },
    { unique: true }
  );

  // Package Indexes
  const packages = db.collection(COLLECTIONS.PACKAGES);

  await packages.createIndex({
    categoryId: 1,
  });

  await packages.createIndex({
    managerId: 1,
  });

  // Keep non-unique until existing package slugs are audited.
  await packages.createIndex({
    slug: 1,
  });

  // Booking Indexes
  const bookings = db.collection(COLLECTIONS.BOOKINGS);

  await bookings.createIndex({
    customerId: 1,
    createdAt: -1,
  });

  await bookings.createIndex({
    managerId: 1,
    status: 1,
    eventDate: 1,
  });

  // Payment Indexes
  const payments = db.collection(COLLECTIONS.PAYMENTS);

  await payments.createIndex(
    { bookingId: 1 },
    { unique: true }
  );

  // Keep existing sparse index configuration.
  await payments.createIndex(
    { transactionId: 1 },
    {
      unique: true,
      sparse: true,
    }
  );

  // Stripe Checkout Session Index
  // Keep existing sparse index configuration.
  await payments.createIndex(
    { stripeSessionId: 1 },
    {
      unique: true,
      sparse: true,
    }
  );

  // Review Indexes
  const reviews = db.collection(COLLECTIONS.REVIEWS);

  await reviews.createIndex(
    { bookingId: 1 },
    { unique: true }
  );

  await reviews.createIndex({
    packageId: 1,
  });

  await reviews.createIndex({
    managerId: 1,
  });

  // Activity Indexes
  const activities = db.collection(COLLECTIONS.ACTIVITIES);

  await activities.createIndex({
    createdAt: -1,
  });

  await activities.createIndex({
    entityType: 1,
    createdAt: -1,
  });

  await activities.createIndex({
    action: 1,
    createdAt: -1,
  });

  // Menu Indexes
  const menus = db.collection(COLLECTIONS.MENUS);

  await menus.createIndex({
    managerId: 1,
    createdAt: -1,
  });

  await menus.createIndex({
    managerId: 1,
    isActive: 1,
  });

  console.log("MongoDB indexes created successfully!");
};
