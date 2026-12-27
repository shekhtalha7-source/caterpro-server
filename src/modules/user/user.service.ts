
import { MongoServerError, ObjectId } from "mongodb";
import AppError from "../../errors/AppError.js";
import { UserRepository } from "./user.repository.js";
import { ActivityService } from "../activity/activity.service.js";
import type { CreateUserInput, IUser, PublicUser } from "./user.interface.js";
import type { AuthUser, Role } from "../../types/express.js";
import { hashPassword } from "../../utils/password.js";

// Remove password hash and internal token fields before any user data leaves the service
const toPublicUser = (user: IUser): PublicUser => {
  const {
    passwordHash: _passwordHash,
    pendingEmail: _pendingEmail,
    emailChangeTokenHash: _emailChangeTokenHash,
    emailChangeTokenExpiresAt: _emailChangeTokenExpiresAt,
    ...publicUser
  } = user;

  return publicUser;
};

// Validate + trim the name
const validateName = (name: unknown): string => {
  if (typeof name !== "string" || !name.trim()) {
    throw new AppError(400, "Name is required");
  }

  if (name.trim().length > 100) {
    throw new AppError(400, "Name must be 100 characters or fewer");
  }

  return name.trim();
};

// Validate + normalize the email (always stored lowercase)
const validateEmail = (email: unknown): string => {
  if (typeof email !== "string" || !email.trim()) {
    throw new AppError(400, "Email is required");
  }

  const normalized = email.trim().toLowerCase();

  // Simple, beginner-friendly email check
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!emailRegex.test(normalized)) {
    throw new AppError(400, "Please provide a valid email address");
  }

  return normalized;
};

// Password policy: 8-100 characters
const validatePassword = (password: unknown): string => {
  if (typeof password !== "string" || !password) {
    throw new AppError(400, "Password is required");
  }

  if (password.length < 8) {
    throw new AppError(400, "Password must be at least 8 characters long");
  }

  if (password.length > 100) {
    throw new AppError(400, "Password must be 100 characters or fewer");
  }

  return password;
};

// Load a user by id or throw 404
const findUserOrThrow = async (id: string): Promise<IUser> => {
  if (!ObjectId.isValid(id)) {
    throw new AppError(400, "Invalid user ID");
  }

  const user = await UserRepository.findUserById(id);

  if (!user) {
    throw new AppError(404, "User not found");
  }

  return user;
};

// 1, Create a user.
// Public register forces role "customer"; the admin route allows
// customer | cateringManager. "admin" can NEVER be created here.
const createUser = async (input: CreateUserInput, actor?: AuthUser) => {
  const name = validateName(input.name);
  const email = validateEmail(input.email);
  validatePassword(input.password);

  const role: Role = input.role ?? "customer";

  if (role !== "customer" && role !== "cateringManager") {
    throw new AppError(
      400,
      "Only customer and cateringManager accounts can be created here"
    );
  }

  // Duplicate email prevention (pre-check + unique index race catch below)
  const existing = await UserRepository.findUserByEmail(email);

  if (existing) {
    throw new AppError(409, "An account with this email already exists");
  }

  const now = new Date();

  const user: IUser = {
    name,
    email,
    passwordHash: await hashPassword(input.password),
    role,
    // Catering managers start unapproved and need an admin approval
    isApproved: role === "customer",
    // Every new account starts active (suspension is a separate admin action)
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };

  try {
    const result = await UserRepository.createUser(user);

    await ActivityService.logActivity(
      actor
        ? {
            actorId: actor.id,
            actorRole: actor.role,
            action: "USER_REGISTERED",
            entityType: "user",
            entityId: result.insertedId,
            description: `Created ${role} account for ${name}`,
          }
        : {
            actorId: result.insertedId,
            actorName: name,
            actorRole: role,
            action: "USER_REGISTERED",
            entityType: "user",
            entityId: result.insertedId,
            description: `Registered ${role} account for ${name}`,
          }
    );

    return toPublicUser({
  _id: result.insertedId,
  ...user,
});
  } catch (error) {
    // Unique index race: same email registered at the same moment
    if (error instanceof MongoServerError && error.code === 11000) {
      throw new AppError(409, "An account with this email already exists");
    }

    throw error;
  }
};

// 2, List all users (admin panel - public fields only)
const listUsers = async () => {
  const users = await UserRepository.findAllUsers();

  return users.map(toPublicUser);
};

// 3, Approve a catering manager (admin action)
const approveUser = async (id: string, actor?: AuthUser) => {
  const user = await findUserOrThrow(id);

  // isApproved is exclusively for catering manager approval
  if (user.role !== "cateringManager") {
    throw new AppError(
      400,
      "Only catering manager accounts can be approved or rejected"
    );
  }

  const updated = await UserRepository.updateUser(id, { isApproved: true });

  if (!updated) {
    throw new AppError(404, "User not found");
  }

  if (actor && !user.isApproved && updated._id) {
    await ActivityService.logActivity({
      actorId: actor.id,
      actorRole: actor.role,
      action: "USER_APPROVED",
      entityType: "user",
      entityId: updated._id,
      description: `Approved catering manager ${updated.name}`,
    });
  }

  return toPublicUser(updated);
};

// 4. Reject a catering manager / withdraw approval
const rejectUser = async (id: string, actor?: AuthUser) => {
  const user = await findUserOrThrow(id);

  if (user.role !== "cateringManager") {
    throw new AppError(
      400,
      "Only catering manager accounts can be approved or rejected"
    );
  }

  const wasApproved = user.isApproved;

  const updated = await UserRepository.updateUser(id, {
    isApproved: false,
  });

  if (!updated) {
    throw new AppError(404, "User not found");
  }

  if (actor && wasApproved && updated._id) {
    await ActivityService.logActivity({
      actorId: actor.id,
      actorRole: actor.role,
      action: "USER_REJECTED",
      entityType: "user",
      entityId: updated._id,
      description: `Rejected catering manager ${updated.name}`,
    });
  }

  return toPublicUser(updated);
};

// 5, Suspend an account (admin action - cannot suspend yourself,
//    which guarantees the last admin can never lock everyone out)
const suspendUser = async (id: string, adminId: string, actor?: AuthUser) => {
  if (id === adminId) {
    throw new AppError(400, "You cannot suspend your own account");
  }

  const user = await findUserOrThrow(id);

  if (!user.isActive) {
    return toPublicUser(user); // already suspended
  }

  const updated = await UserRepository.updateUser(id, { isActive: false });

  if (!updated) {
    throw new AppError(404, "User not found");
  }

  if (actor && updated._id) {
    await ActivityService.logActivity({
      actorId: actor.id,
      actorRole: actor.role,
      action: "USER_SUSPENDED",
      entityType: "user",
      entityId: updated._id,
      description: `Suspended user ${updated.name}`,
    });
  }

  return toPublicUser(updated);
};

// 6, Activate a suspended account (admin action)
const activateUser = async (id: string, actor?: AuthUser) => {
  const user = await findUserOrThrow(id);

  if (user.isActive) {
    return toPublicUser(user); // already active
  }

  const updated = await UserRepository.updateUser(id, { isActive: true });

  if (!updated) {
    throw new AppError(404, "User not found");
  }

  if (actor && updated._id) {
    await ActivityService.logActivity({
      actorId: actor.id,
      actorRole: actor.role,
      action: "USER_ACTIVATED",
      entityType: "user",
      entityId: updated._id,
      description: `Activated user ${updated.name}`,
    });
  }

  return toPublicUser(updated);
};

// 7, Change a user's role (admin-only endpoint - the protected way to
//    assign the admin role. You cannot change your own role, so the
//    last admin can never remove themselves by accident.)
const changeRole = async (
  id: string,
  adminId: string,
  newRole: unknown,
  actor?: AuthUser
) => {
  if (id === adminId) {
    throw new AppError(400, "You cannot change your own role");
  }

  if (
    newRole !== "customer" &&
    newRole !== "cateringManager" &&
    newRole !== "admin"
  ) {
    throw new AppError(400, "Invalid role");
  }

  const user = await findUserOrThrow(id);

  const updates: Partial<IUser> = { role: newRole as Role };

  // Giving someone the cateringManager role always resets approval
  if (newRole === "cateringManager") {
    updates.isApproved = false;
  }

  const updated = await UserRepository.updateUser(id, updates);

  if (!updated) {
    throw new AppError(404, "User not found");
  }

  if (actor && user.role !== newRole && updated._id) {
    await ActivityService.logActivity({
      actorId: actor.id,
      actorRole: actor.role,
      action: "USER_ROLE_CHANGED",
      entityType: "user",
      entityId: updated._id,
      description: `Changed role for ${updated.name} from ${user.role} to ${newRole}`,
    });
  }

  return toPublicUser(updated);
};
// Create an Admin account through the protected Admin registration route.
// This function must only be called after the Admin Security Code is verified.
const createAdminUser = async (
  input: Pick<CreateUserInput, "name" | "email" | "password">
) => {
  const name = validateName(input.name);
  const email = validateEmail(input.email);
  validatePassword(input.password);

  const existing = await UserRepository.findUserByEmail(email);

  if (existing) {
    throw new AppError(409, "An account with this email already exists");
  }

  const now = new Date();

  const user: IUser = {
    name,
    email,
    passwordHash: await hashPassword(input.password),
    role: "admin",
    isApproved: true,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };

  try {
    const result = await UserRepository.createUser(user);

    await ActivityService.logActivity({
      actorId: result.insertedId,
      actorName: name,
      actorRole: "admin",
      action: "USER_REGISTERED",
      entityType: "user",
      entityId: result.insertedId,
      description: `Registered admin account for ${name}`,
    });

    return toPublicUser({
      _id: result.insertedId,
      ...user,
    });
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      throw new AppError(409, "An account with this email already exists");
    }

    throw error;
  }
};
export const UserService = {
  toPublicUser,
  createUser,
  listUsers,
  approveUser,
  rejectUser,
  suspendUser,
  activateUser,
  changeRole,
   createAdminUser,
};
