
import { ObjectId } from "mongodb";
import jwt from "jsonwebtoken";
import AppError from "../../errors/AppError.js";
import { env } from "../../config/env.js";
import { UserRepository } from "../user/user.repository.js";
import { UserService } from "../user/user.service.js";
import { comparePassword } from "../../utils/password.js";
import type { IUser, PublicUser } from "../user/user.interface.js";
import type {
  AuthResponse,
  LoginInput,
  RegisterInput,
} from "./auth.interface.js";

// Create a signed JWT. The payload is exactly { id, role }.
const signToken = (user: IUser): string => {
  if (!env.JWT_SECRET) {
    throw new AppError(500, "JWT_SECRET is not configured on the server");
  }

  if (!user._id) {
    throw new AppError(500, "User data is incomplete");
  }

  return jwt.sign(
    { id: user._id.toString(), role: user.role },
    env.JWT_SECRET,
    { expiresIn: "7d" } // tokens are valid for 7 days
  );
};

// 1, Register (public) - ALWAYS creates a customer account.
//    admin and cateringManager roles are rejected here; catering manager
//    accounts are created by an admin through POST /api/users.
const register = async (input: RegisterInput): Promise<AuthResponse> => {
  if (input.role !== undefined && input.role !== "customer") {
    throw new AppError(
      400,
      "Only customer accounts can be created through public registration"
    );
  }

  const user = await UserService.createUser({
    name: input.name,
    email: input.email,
    password: input.password,
    role: "customer",
  });

  return {
    user: UserService.toPublicUser(user),
    token: signToken(user),
  };
};

// 2, Login
const login = async (input: LoginInput): Promise<AuthResponse> => {
  const email =
    typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const password = typeof input.password === "string" ? input.password : "";

  if (!email || !password) {
    throw new AppError(400, "Email and password are required");
  }

  const user = await UserRepository.findUserByEmail(email);

  // Same message for both cases - never reveal whether the email exists
  if (!user) {
    throw new AppError(401, "Invalid email or password");
  }

  const passwordMatches = await comparePassword(password, user.passwordHash);

  if (!passwordMatches) {
    throw new AppError(401, "Invalid email or password");
  }

  // Password checked first, then suspension (accounts cannot be probed
  // without the correct password)
  if (!user.isActive) {
    throw new AppError(403, "Your account has been suspended");
  }

  // Catering managers need admin approval before they can log in
  if (user.role === "cateringManager" && !user.isApproved) {
    throw new AppError(403, "Your account is awaiting admin approval");
  }

  return {
    user: UserService.toPublicUser(user),
    token: signToken(user),
  };
};

// 3, Current user profile (requires authenticate middleware)
const getMe = async (userId: string): Promise<PublicUser> => {
  const user = await UserRepository.findUserById(userId);

  if (!user) {
    throw new AppError(401, "Account no longer exists. Please log in again.");
  }

  if (!user.isActive) {
    throw new AppError(403, "Your account has been suspended");
  }

  return UserService.toPublicUser(user);
};

// Name validation - identical rules to the private validateName helper in
// user.service.ts (that helper is not exported, and this step may only
// modify auth.service.ts - see report note about consolidating the helper)
const validateName = (name: unknown): string => {
  if (typeof name !== "string" || !name.trim()) {
    throw new AppError(400, "Name is required");
  }

  if (name.trim().length > 100) {
    throw new AppError(400, "Name must be 100 characters or fewer");
  }

  return name.trim();
};

// 4, Update the current user's profile (PATCH /me).
//    Approved scope: NAME ONLY (email and everything else is rejected).
//    Identity comes exclusively from the JWT-derived userId argument -
//    never from the request body or URL. The body is untrusted: anything
//    other than a single "name" field is rejected with 400, so protected
//    fields (role, isActive, isApproved, passwordHash, _id, createdAt)
//    can never be written through this endpoint, and raw input is never
//    passed to the repository.
const updateMe = async (
  userId: string,
  input: unknown
): Promise<PublicUser> => {
  // Identify the user only by the token-derived id
  if (!ObjectId.isValid(userId)) {
    throw new AppError(400, "Invalid user ID");
  }

  // The account must still exist (same wording as getMe)
  const user = await UserRepository.findUserById(userId);

  if (!user) {
    throw new AppError(401, "Account no longer exists. Please log in again.");
  }

  // Suspended accounts cannot change anything (mirrors getMe;
  // authenticate already blocks them - this is the second line of defense)
  if (!user.isActive) {
    throw new AppError(403, "Your account has been suspended");
  }

  // The body must be a plain object carrying at least one field
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new AppError(400, "Request body must be an object");
  }

  const body = input as Record<string, unknown>;
  const fields = Object.keys(body);

  if (fields.length === 0) {
    throw new AppError(400, "No update fields provided");
  }

  // Strict whitelist: "name" is the only editable field. Unsupported
  // fields reject the ENTIRE request - never silently ignored
  if (fields.some((field) => field !== "name")) {
    throw new AppError(400, "Only the name field can be updated");
  }

  // Validate + trim with the same rules as user creation
  const name = validateName(body.name);

  // Explicitly constructed safe update object: only "name" can reach the
  // database (updatedAt is added by the repository itself)
  const updated = await UserRepository.updateUser(userId, { name });

  if (!updated) {
    throw new AppError(401, "Account no longer exists. Please log in again.");
  }

  // Public shape only - the password hash never leaves the service
  return UserService.toPublicUser(updated);
};

// 5, Logout.
// Stateless Bearer tokens: there is no server session to destroy.
// The frontend must delete the stored token. The token itself remains
// valid until it expires (7 days) - documented in DEPLOYMENT.md as a
// future improvement (token revocation / refresh tokens).
const logout = async () => {
  return { message: "Logged out successfully" };
};

export const AuthService = {
  register,
  login,
  getMe,
  updateMe,
  logout,
};
