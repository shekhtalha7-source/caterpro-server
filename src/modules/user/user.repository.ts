
import { ObjectId } from "mongodb";
import { connectDB } from "../../config/mongodb.js";
import { COLLECTIONS } from "../../config/collections.js";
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

// Count Admins (used by the one-time admin seed script)
const countAdmins = async () => {
  const collection = await getUserCollection();

  return collection.countDocuments({ role: "admin" });
};

export const UserRepository = {
  getCollection: getUserCollection,
  createUser,
  findUserByEmail,
  findUserById,
  findAllUsers,
  updateUser,
  countAdmins,
};
