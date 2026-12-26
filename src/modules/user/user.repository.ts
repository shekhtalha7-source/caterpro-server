
import { ObjectId, MongoServerError } from "mongodb";
import { connectDB, getMongoClient } from "../../config/mongodb.js";
import { COLLECTIONS } from "../../config/collections.js";
import AppError from "../../errors/AppError.js";
import type { IUser } from "./user.interface.js";

const getUserCollection = async () => {
  const db = await connectDB();

  return db.collection<IUser>(COLLECTIONS.USERS);
};

// Create User
const createUser = async (payload: IUser) => {
  const collection = await getUserCollection();

  return collection.insertOne(payload);
};

// Create the first Admin safely using MongoDB transaction
const createInitialAdmin = async (payload: IUser) => {
  const db = await connectDB();
  const mongoClient = await getMongoClient();

  const session = mongoClient.startSession();

  try {
    const result = await session.withTransaction(async () => {
      const usersCollection = db.collection<IUser>(COLLECTIONS.USERS);

      // Check whether an Admin already exists
      const adminCount = await usersCollection.countDocuments(
        { role: "admin" },
        { session }
      );

      if (adminCount > 0) {
        throw new AppError(
          409,
          "Initial Admin registration has already been completed"
        );
      }

      // Generate a fixed ID for the first Admin
      const adminId = new ObjectId();

      // Unique bootstrap record prevents concurrent first Admin creation
      const bootstrapCollection = db.collection<{
        _id: string;
        adminId: ObjectId;
        createdAt: Date;
      }>("system_bootstrap");

      await bootstrapCollection.insertOne(
        {
          _id: "initial-admin",
          adminId,
          createdAt: new Date(),
        },
        { session }
      );

      // Insert the first Admin
      const admin = {
        ...payload,
        _id: adminId,
      };

      return usersCollection.insertOne(admin, { session });
    });

    if (!result) {
      throw new Error("Initial Admin registration transaction failed");
    }

    return result;
  } catch (error: unknown) {
    if (
      error instanceof MongoServerError &&
      error.code === 11000
    ) {
      throw new AppError(
        409,
        "Initial Admin registration is already completed or the email is already registered"
      );
    }

    throw error;
  } finally {
    await session.endSession();
  }
};

// Find User By Email (emails are stored lowercase)
const findUserByEmail = async (email: string) => {
  const collection = await getUserCollection();

  return collection.findOne({ email });
};

// Find User By ID
const findUserById = async (id: string) => {
  const collection = await getUserCollection();

  return collection.findOne({ _id: new ObjectId(id) });
};

// Find All Users (admin list, newest first)
const findAllUsers = async () => {
  const collection = await getUserCollection();

  return collection.find({}).sort({ createdAt: -1 }).toArray();
};

// Update User (approve/reject/suspend/activate/role change)
const updateUser = async (id: string, payload: Partial<IUser>) => {
  const collection = await getUserCollection();

  return collection.findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set: { ...payload, updatedAt: new Date() } },
    { returnDocument: "after" }
  );
};

// Store pending email-change fields (hashed token only, never raw token)
const setPendingEmailChange = async (
  id: string,
  payload: {
    pendingEmail: string;
    emailChangeTokenHash: string;
    emailChangeTokenExpiresAt: Date;
  }
) => {
  const collection = await getUserCollection();

  return collection.findOneAndUpdate(
    { _id: new ObjectId(id), isActive: true },
    { $set: { ...payload, updatedAt: new Date() } },
    { returnDocument: "after" }
  );
};

// Clear pending email-change fields by user ID
const clearPendingEmailChange = async (id: string) => {
  const collection = await getUserCollection();

  return collection.findOneAndUpdate(
    { _id: new ObjectId(id) },
    {
      $unset: {
        pendingEmail: "",
        emailChangeTokenHash: "",
        emailChangeTokenExpiresAt: "",
      },
      $set: { updatedAt: new Date() },
    },
    { returnDocument: "after" }
  );
};

// Clear pending email-change fields by token hash
const clearPendingEmailChangeByTokenHash = async (tokenHash: string) => {
  const collection = await getUserCollection();

  return collection.findOneAndUpdate(
    { emailChangeTokenHash: tokenHash },
    {
      $unset: {
        pendingEmail: "",
        emailChangeTokenHash: "",
        emailChangeTokenExpiresAt: "",
      },
      $set: { updatedAt: new Date() },
    },
    { returnDocument: "after" }
  );
};

// Atomically confirm email change
const confirmEmailChangeByTokenHash = async (
  tokenHash: string,
  now: Date
) => {
  const collection = await getUserCollection();

  return collection.findOneAndUpdate(
    {
      emailChangeTokenHash: tokenHash,
      emailChangeTokenExpiresAt: { $gt: now },
      pendingEmail: { $type: "string", $ne: "" },
      isActive: true,
    },
    [
      {
        $set: {
          email: "$pendingEmail",
          updatedAt: now,
        },
      },
      {
        $unset: [
          "pendingEmail",
          "emailChangeTokenHash",
          "emailChangeTokenExpiresAt",
        ],
      },
    ],
    { returnDocument: "after" }
  );
};

// Count Admins
const countAdmins = async () => {
  const collection = await getUserCollection();

  return collection.countDocuments({ role: "admin" });
};

export const UserRepository = {
  getCollection: getUserCollection,
  createUser,
  createInitialAdmin,
  findUserByEmail,
  findUserById,
  findAllUsers,
  updateUser,
  setPendingEmailChange,
  clearPendingEmailChange,
  clearPendingEmailChangeByTokenHash,
  confirmEmailChangeByTokenHash,
  countAdmins,
};
