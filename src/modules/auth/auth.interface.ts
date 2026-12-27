
import type { PublicUser } from "../user/user.interface.js";

// Public registration input.
// Public registration can create customer or cateringManager
export type RegistrationRole = "customer" | "cateringManager";

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  role?: RegistrationRole;
}

// Admin registration input.
// Admin registration requires a valid Security Code.
export interface AdminRegisterInput {
  name: string;
  email: string;
  password: string;
  adminCode: string;
}

// Login input
export interface LoginInput {
  email: string;
  password: string;
}

// What register and login return
export interface AuthResponse {
  user: PublicUser;
  token: string;
}

// Update current user profile input (authenticated user only)
export interface UpdateMeInput {
  name?: string;
  phone?: string;
  address?: string;
}

// Change password input (authenticated user only)
export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

// Request email change input (authenticated user only)
export interface RequestEmailChangeInput {
  newEmail: string;
  currentPassword: string;
}

// Verify email change input (single-use verification token)
export interface VerifyEmailChangeInput {
  token: string;
}
