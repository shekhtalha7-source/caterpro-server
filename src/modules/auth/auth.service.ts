
import crypto from "node:crypto";
import { MongoServerError, ObjectId } from "mongodb";
import jwt from "jsonwebtoken";

import AppError from "../../errors/AppError.js";
import { env } from "../../config/env.js";
import { assertEmailConfigured } from "../../config/resend.js";
import { sendEmailChangeVerificationEmail } from "../../utils/email.js";
import { UserRepository } from "../user/user.repository.js";
import { UserService } from "../user/user.service.js";
import { ActivityService } from "../activity/activity.service.js";
import { comparePassword, hashPassword } from "../../utils/password.js";

import type { IUser, PublicUser } from "../user/user.interface.js";
import type {
  AuthResponse,
  LoginInput,
  RegisterInput,
  UpdateMeInput,
   AdminRegisterInput,
  
} from "./auth.interface.js";

// Create JWT
const signToken = (
  user: Pick<IUser, "_id" | "role">
): string => {
  if (!env.JWT_SECRET) {
    throw new AppError(500, "JWT_SECRET is not configured on the server");
  }

  if (!user._id) {
    throw new AppError(500, "User data is incomplete");
  }

  return jwt.sign(
    { id: user._id.toString(), role: user.role },
    env.JWT_SECRET,
    { expiresIn: "7d" }
  );
};

// 1. Register Customer or Catering Manager
const register = async (input: RegisterInput): Promise<AuthResponse> => {
  const role = input.role ?? "customer";

  if (role !== "customer" && role !== "cateringManager") {
    throw new AppError(400, "Invalid registration role");
  }

  const user = await UserService.createUser({
    name: input.name,
    email: input.email,
    password: input.password,
    role,
  });

  return {
    user,
    token: signToken(user),
  };
};

// 2. Register Admin using Security Code
const registerInitialAdmin = async (
  input: AdminRegisterInput
): Promise<AuthResponse> => {
  if (!input || typeof input !== "object") {
    throw new AppError(400, "Invalid registration data");
  }

  const suppliedCode =
    typeof input.adminCode === "string"
      ? input.adminCode.trim()
      : "";

  const expectedCode =
    typeof env.ADMIN_SIGNUP_CODE === "string"
      ? env.ADMIN_SIGNUP_CODE.trim()
      : "";

  // Never allow Admin registration without server configuration
  if (!expectedCode) {
    throw new AppError(
      500,
      "Admin registration is not configured on the server"
    );
  }

  if (!suppliedCode) {
    throw new AppError(400, "Admin Security Code is required");
  }

  const suppliedBuffer = Buffer.from(suppliedCode, "utf8");
  const expectedBuffer = Buffer.from(expectedCode, "utf8");

  // Constant-time comparison to protect the Security Code
  const isValidCode =
    suppliedBuffer.length === expectedBuffer.length &&
    crypto.timingSafeEqual(suppliedBuffer, expectedBuffer);

  if (!isValidCode) {
    throw new AppError(403, "Invalid Admin Security Code");
  }

  // Create Admin only after successful Security Code verification
  const user = await UserService.createAdminUser({
    name: input.name,
    email: input.email,
    password: input.password,
  });

  return {
    user,
    token: signToken(user),
  };
};


// 3. Login
const login = async (input: LoginInput): Promise<AuthResponse> => {
  const email =
    typeof input.email === "string"
      ? input.email.trim().toLowerCase()
      : "";

  const password =
    typeof input.password === "string"
      ? input.password
      : "";

  if (!email || !password) {
    throw new AppError(400, "Email and password are required");
  }

  const user = await UserRepository.findUserByEmail(email);

  if (!user || !user.passwordHash) {
    throw new AppError(401, "Invalid email or password");
  }

  const passwordMatches = await comparePassword(
    password,
    user.passwordHash
  );

  if (!passwordMatches) {
    throw new AppError(401, "Invalid email or password");
  }

  if (!user.isActive) {
    throw new AppError(403, "Your account has been suspended");
  }

  if (user.role === "cateringManager" && !user.isApproved) {
    throw new AppError(
      403,
      "Your account is awaiting admin approval"
    );
  }

  return {
    user: UserService.toPublicUser(user),
    token: signToken(user),
  };
};

// 4. Current user profile
const getMe = async (userId: string): Promise<PublicUser> => {
  const user = await UserRepository.findUserById(userId);

  if (!user) {
    throw new AppError(
      401,
      "Account no longer exists. Please log in again."
    );
  }

  if (!user.isActive) {
    throw new AppError(403, "Your account has been suspended");
  }

  return UserService.toPublicUser(user);
};

// Name validation
const validateName = (name: unknown): string => {
  if (typeof name !== "string" || !name.trim()) {
    throw new AppError(400, "Name is required");
  }

  if (name.trim().length > 100) {
    throw new AppError(400, "Name must be 100 characters or fewer");
  }

  return name.trim();
};

// Bangladesh mobile number validation
const BD_PHONE_REGEX = /^01[3-9]\d{8}$/;

const validatePhone = (phone: unknown): string => {
  if (typeof phone !== "string") {
    throw new AppError(400, "Phone must be a string");
  }

  const trimmed = phone.trim();

  if (!BD_PHONE_REGEX.test(trimmed)) {
    throw new AppError(
      400,
      "Please provide a valid Bangladesh mobile number (01[3-9]XXXXXXXX)"
    );
  }

  return trimmed;
};

// Address validation
const validateAddress = (address: unknown): string => {
  if (typeof address !== "string") {
    throw new AppError(400, "Address must be a string");
  }

  const trimmed = address.trim();

  if (trimmed.length > 250) {
    throw new AppError(400, "Address must be 250 characters or fewer");
  }

  return trimmed;
};

// 5. Update current user profile
const updateMe = async (
  userId: string,
  input: unknown
): Promise<PublicUser> => {
  if (!ObjectId.isValid(userId)) {
    throw new AppError(400, "Invalid user ID");
  }

  const user = await UserRepository.findUserById(userId);

  if (!user) {
    throw new AppError(
      401,
      "Account no longer exists. Please log in again."
    );
  }

  if (!user.isActive) {
    throw new AppError(403, "Your account has been suspended");
  }

  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new AppError(400, "Request body must be an object");
  }

  const body = input as Record<string, unknown>;
  const fields = Object.keys(body);

  if (fields.length === 0) {
    throw new AppError(400, "No update fields provided");
  }

  const allowedFields = new Set(["name", "phone", "address"]);

  if (fields.some((field) => !allowedFields.has(field))) {
    throw new AppError(
      400,
      "Only name, phone, and address fields can be updated"
    );
  }

  const updates: UpdateMeInput = {};

  if (Object.hasOwn(body, "name")) {
    updates.name = validateName(body.name);
  }

  if (Object.hasOwn(body, "phone")) {
    updates.phone = validatePhone(body.phone);
  }

  if (Object.hasOwn(body, "address")) {
    updates.address = validateAddress(body.address);
  }

  const updated = await UserRepository.updateUser(userId, updates);

  if (!updated) {
    throw new AppError(
      401,
      "Account no longer exists. Please log in again."
    );
  }

  return UserService.toPublicUser(updated);
};

// Password validation
const validatePassword = (password: unknown): string => {
  if (typeof password !== "string" || !password) {
    throw new AppError(400, "New password is required");
  }

  if (password.length < 8) {
    throw new AppError(400, "Password must be at least 8 characters long");
  }

  if (password.length > 100) {
    throw new AppError(400, "Password must be 100 characters or fewer");
  }

  return password;
};

// 6. Change current user's password (Legacy Backend accounts)
const changePassword = async (
  userId: string,
  input: unknown
): Promise<{ message: string }> => {
  if (!ObjectId.isValid(userId)) {
    throw new AppError(400, "Invalid user ID");
  }

  const user = await UserRepository.findUserById(userId);

  if (!user) {
    throw new AppError(
      401,
      "Account no longer exists. Please log in again."
    );
  }

  if (!user.isActive) {
    throw new AppError(403, "Your account has been suspended");
  }

  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new AppError(400, "Request body must be an object");
  }

  const body = input as Record<string, unknown>;
  const fields = Object.keys(body);

  if (fields.length === 0) {
    throw new AppError(400, "No password fields provided");
  }

  const allowedFields = new Set(["currentPassword", "newPassword"]);

  if (fields.some((field) => !allowedFields.has(field))) {
    throw new AppError(
      400,
      "Only currentPassword and newPassword fields are allowed"
    );
  }

  if (
    typeof body.currentPassword !== "string" ||
    !body.currentPassword
  ) {
    throw new AppError(400, "Current password is required");
  }

  if (!user.passwordHash) {
    throw new AppError(
      400,
      "Please use Better Auth password management for this account"
    );
  }

  const currentPassword = body.currentPassword;
  const newPassword = validatePassword(body.newPassword);

  const passwordMatches = await comparePassword(
    currentPassword,
    user.passwordHash
  );

  if (!passwordMatches) {
    throw new AppError(400, "Current password is incorrect");
  }

  if (newPassword === currentPassword) {
    throw new AppError(
      400,
      "New password must be different from your current password"
    );
  }

  const passwordHash = await hashPassword(newPassword);

  const updated = await UserRepository.updateUser(userId, {
    passwordHash,
  });

  if (!updated) {
    throw new AppError(
      401,
      "Account no longer exists. Please log in again."
    );
  }

  return { message: "Password changed successfully" };
};

// Email-change token settings
const EMAIL_CHANGE_TOKEN_BYTES = 32;
const EMAIL_CHANGE_TOKEN_TTL_MINUTES = 15;
const EMAIL_CHANGE_TOKEN_TTL_MS =
  EMAIL_CHANGE_TOKEN_TTL_MINUTES * 60 * 1000;

const EMAIL_CHANGE_TOKEN_HEX_REGEX = /^[a-f0-9]{64}$/;

// Hash verification token
const hashVerificationToken = (rawToken: string): string => {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
};

// New email validation
const validateNewEmail = (email: unknown): string => {
  if (typeof email !== "string" || !email.trim()) {
    throw new AppError(400, "New email is required");
  }

  const normalized = email.trim().toLowerCase();

  if (
    normalized.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)
  ) {
    throw new AppError(400, "Please provide a valid email address");
  }

  return normalized;
};

// 7. Request email change (Legacy Backend accounts)
const requestEmailChange = async (
  userId: string,
  input: unknown
): Promise<{ message: string; expiresAt: Date }> => {
  if (!ObjectId.isValid(userId)) {
    throw new AppError(400, "Invalid user ID");
  }

  const user = await UserRepository.findUserById(userId);

  if (!user) {
    throw new AppError(
      401,
      "Account no longer exists. Please log in again."
    );
  }

  if (!user.isActive) {
    throw new AppError(403, "Your account has been suspended");
  }

  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new AppError(400, "Request body must be an object");
  }

  const body = input as Record<string, unknown>;
  const fields = Object.keys(body);

  if (fields.length === 0) {
    throw new AppError(400, "New email and current password are required");
  }

  const allowedFields = new Set(["newEmail", "currentPassword"]);

  if (fields.some((field) => !allowedFields.has(field))) {
    throw new AppError(
      400,
      "Only newEmail and currentPassword fields are allowed"
    );
  }

  if (
    typeof body.currentPassword !== "string" ||
    !body.currentPassword
  ) {
    throw new AppError(400, "Current password is required");
  }

  if (!user.passwordHash) {
    throw new AppError(
      400,
      "Please use Better Auth email management for this account"
    );
  }

  const newEmail = validateNewEmail(body.newEmail);

  const passwordMatches = await comparePassword(
    body.currentPassword,
    user.passwordHash
  );

  if (!passwordMatches) {
    throw new AppError(400, "Current password is incorrect");
  }

  if (newEmail === user.email) {
    throw new AppError(
      400,
      "New email must be different from your current email"
    );
  }

  const existing = await UserRepository.findUserByEmail(newEmail);

  if (existing) {
    throw new AppError(409, "An account with this email already exists");
  }

  assertEmailConfigured();

  const rawToken = crypto
    .randomBytes(EMAIL_CHANGE_TOKEN_BYTES)
    .toString("hex");

  const emailChangeTokenHash = hashVerificationToken(rawToken);

  const emailChangeTokenExpiresAt = new Date(
    Date.now() + EMAIL_CHANGE_TOKEN_TTL_MS
  );

  const saved = await UserRepository.setPendingEmailChange(userId, {
    pendingEmail: newEmail,
    emailChangeTokenHash,
    emailChangeTokenExpiresAt,
  });

  if (!saved) {
    throw new AppError(
      401,
      "Account no longer exists. Please log in again."
    );
  }

  const baseUrl = env.CLIENT_URL.replace(/\/+$/, "");

  const verificationUrl =
    `${baseUrl}/verify-email-change?token=${encodeURIComponent(rawToken)}`;

  try {
    await sendEmailChangeVerificationEmail({
      to: newEmail,
      name: user.name,
      verificationUrl,
      expiresInMinutes: EMAIL_CHANGE_TOKEN_TTL_MINUTES,
    });
  } catch (error) {
    await UserRepository.clearPendingEmailChangeByTokenHash(
      emailChangeTokenHash
    );

    throw error;
  }

  return {
    message:
      "Verification email sent. Please check your new email inbox to confirm the change.",
    expiresAt: emailChangeTokenExpiresAt,
  };
};

// 8. Confirm email change
const verifyEmailChange = async (
  input: unknown
): Promise<{ message: string }> => {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new AppError(400, "Request body must be an object");
  }

  const body = input as Record<string, unknown>;
  const fields = Object.keys(body);

  if (fields.length === 0) {
    throw new AppError(400, "Verification token is required");
  }

  if (fields.some((field) => field !== "token")) {
    throw new AppError(400, "Only the token field is allowed");
  }

  if (typeof body.token !== "string" || !body.token.trim()) {
    throw new AppError(400, "Verification token is required");
  }

  const rawToken = body.token.trim();

  if (!EMAIL_CHANGE_TOKEN_HEX_REGEX.test(rawToken)) {
    throw new AppError(400, "Invalid or expired verification token");
  }

  const tokenHash = hashVerificationToken(rawToken);

  let updated: IUser | null;

  try {
    updated = await UserRepository.confirmEmailChangeByTokenHash(
      tokenHash,
      new Date()
    );
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      await UserRepository.clearPendingEmailChangeByTokenHash(tokenHash);

      throw new AppError(409, "An account with this email already exists");
    }

    throw error;
  }

  if (!updated) {
    throw new AppError(400, "Invalid or expired verification token");
  }

  return { message: "Email address updated successfully" };
};

// 9. Logout
const logout = async (): Promise<{ message: string }> => {
  return { message: "Logged out successfully" };
};

export const AuthService = {
  register,
  login,
  getMe,
  updateMe,
  changePassword,
  requestEmailChange,
  verifyEmailChange,
  logout,
  registerInitialAdmin,
  
};
