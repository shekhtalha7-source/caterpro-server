
import { ObjectId } from "mongodb";

import { connectDB, getMongoClient } from "../config/mongodb.js";
import { COLLECTIONS } from "../config/collections.js";
import type { IUser } from "../modules/user/user.interface.js";

const ACCOUNT_COLLECTION = "account";
const EXECUTE = process.argv.includes("--execute");

const runMigration = async () => {
  const db = await connectDB();
  const client = await getMongoClient();

  try {
    const usersCollection = db.collection<IUser>(COLLECTIONS.USERS);

    const accountsCollection = db.collection<{
      _id: ObjectId;
      userId: ObjectId;
      accountId: string;
      providerId: string;
      password: string;
      createdAt: Date;
      updatedAt: Date;
    }>(ACCOUNT_COLLECTION);

    const users = await usersCollection.find({}).toArray();

    let migrated = 0;
    let skipped = 0;
    let invalid = 0;

    console.log(
      EXECUTE
        ? "\n========== MIGRATION EXECUTION =========="
        : "\n========== MIGRATION DRY RUN =========="
    );

    for (const user of users) {
      if (!user._id || !ObjectId.isValid(user._id)) {
        invalid++;
        console.log(`[INVALID ID] ${user.email}`);
        continue;
      }

      const userId = user._id;
      const userIdString = userId.toHexString();

      const existingAccount = await accountsCollection.findOne({
        providerId: "credential",
        userId,
      });

      if (existingAccount) {
        skipped++;
        console.log(`[ALREADY EXISTS] ${user.email}`);
        continue;
      }

      if (
        !user.passwordHash ||
        !/^\$2[aby]\$\d{2}\$/.test(user.passwordHash)
      ) {
        invalid++;
        console.log(`[INVALID OR NON-BCRYPT HASH] ${user.email}`);
        continue;
      }

      if (EXECUTE) {
        const now = new Date();

        await accountsCollection.insertOne({
          _id: new ObjectId(),
          userId,
          accountId: userIdString,
          providerId: "credential",
          password: user.passwordHash,
          createdAt: now,
          updatedAt: now,
        });

        migrated++;
        console.log(`[MIGRATED] ${user.email}`);
      } else {
        migrated++;
        console.log(`[READY] ${user.email} | Role: ${user.role}`);
      }
    }

    console.log("\n========== SUMMARY ==========");
    console.log(`Total users: ${users.length}`);
    console.log(
      EXECUTE ? `Successfully migrated: ${migrated}` : `Ready to migrate: ${migrated}`
    );
    console.log(`Skipped existing accounts: ${skipped}`);
    console.log(`Invalid or unsupported records: ${invalid}`);

    if (!EXECUTE) {
      console.log("\nDRY RUN ONLY. No database records were changed.");
      console.log("Use --execute only after reviewing this output.");
    }
  } finally {
    await client.close();
  }
};

runMigration().catch((error: unknown) => {
  console.error("Migration failed:", error);
  process.exitCode = 1;
});
