
// One-time admin bootstrap (trusted database seeding process).
//
// Usage:
//   1. Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD (see .env.example)
//   2. Run:  npm run seed:admin
//
// The script REFUSES to run if an admin already exists, so it can only
// create the FIRST admin. Additional admins are created later by an
// existing admin through PATCH /api/users/:id/role.
import { MongoServerError } from "mongodb";
import { env } from "../config/env.js";
import { connectDB } from "../config/mongodb.js";
import { createDatabaseIndexes } from "../config/database-indexes.js";
import { UserRepository } from "../modules/user/user.repository.js";
import { hashPassword } from "../utils/password.js";

function fail(message: string): never {
  console.error(`SEED FAILED: ${message}`);
  process.exit(1);
}

const run = async () => {
  // 1. Required inputs (never hardcoded)
  const email = (process.env.SEED_ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD || "";
  const name = (process.env.SEED_ADMIN_NAME || "Administrator").trim();

  if (!email || !password) {
    fail(
      "Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD first (see .env.example)"
    );
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    fail("SEED_ADMIN_EMAIL is not a valid email address");
  }

  if (password.length < 8) {
    fail("SEED_ADMIN_PASSWORD must be at least 8 characters long");
  }

  if (!env.MONGODB_URI) {
    fail("MONGODB_URI is not configured");
  }

  // 2. Connect to the database
  const db = await connectDB();

  // 3. Apply indexes (idempotent)
  await createDatabaseIndexes(db);

  // 4. ONE-TIME guarantee: refuse if any admin already exists
  const adminCount = await UserRepository.countAdmins();

  if (adminCount > 0) {
    fail(
      `An admin already exists (${adminCount}). This bootstrap is one-time - ` +
        "use PATCH /api/users/:id/role to create more admins."
    );
  }

  // 5. Create the first admin
  const now = new Date();

  try {
    await UserRepository.createUser({
      name,
      email,
      passwordHash: await hashPassword(password),
      role: "admin",
      isApproved: true,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      fail("An account with this email already exists");
    }

    throw error;
  }

  console.log(`Admin created successfully: ${email}`);
  console.log("Next step: log in via POST /api/auth/login");
  process.exit(0);
};

run().catch((error) => {
  fail(error instanceof Error ? error.message : String(error));
});
