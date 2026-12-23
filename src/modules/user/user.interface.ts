
import type { ObjectId } from "mongodb";
import type { Role } from "../../types/express.js";

// User Interface (stored in the "users" collection)
export interface IUser {
  _id?: ObjectId;

  // Profile
  name: string;
  email: string; // stored lowercase, unique index

  // Security - never returned by any API response
  passwordHash: string;

  // Access control
  role: Role; // "customer" | "cateringManager" | "admin"
  isApproved: boolean; // catering manager approval (always true for customer/admin)
  isActive: boolean; // suspension switch (false = cannot log in or use tokens)

  createdAt: Date;
  updatedAt: Date;
}

// The only user shape the API ever returns (password hash removed)
export type PublicUser = Omit<IUser, "passwordHash">;

// Data accepted when creating a user.
// role/approval/active flags are decided by the backend, never trusted from the body.
export interface CreateUserInput {
  name: string;
  email: string;
  password: string;
  role?: Role; // defaults to "customer"; "admin" is rejected by the service
}
