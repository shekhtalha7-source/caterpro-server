
import type { ObjectId } from "mongodb";
import type { Role } from "../../types/express.js";

// User Interface (stored in the "users" collection)
export interface IUser {
  _id?: ObjectId;

  // Profile
  name: string;
  email: string;
  phone?: string;
  address?: string;

  // Security - never returned by any API response
  passwordHash?: string;

  // Pending email change - never returned by any API response
  pendingEmail?: string;
  emailChangeTokenHash?: string;
  emailChangeTokenExpiresAt?: Date;

  // Access control
  role: Role;
  isApproved: boolean;
  isActive: boolean;

  createdAt: Date;
  updatedAt: Date;
}

// The only user shape the API ever returns
export type PublicUser = Omit<
  IUser,
  | "passwordHash"
  | "pendingEmail"
  | "emailChangeTokenHash"
  | "emailChangeTokenExpiresAt"
>;

// Data accepted when creating a user.
// Role and account flags are controlled by the backend.
export interface CreateUserInput {
  name: string;
  email: string;
  password: string;
  role?: Role;
}
