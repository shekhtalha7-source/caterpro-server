import type { NextFunction, Request, Response } from "express";
import { ObjectId } from "mongodb";
import jwt from "jsonwebtoken";
import AppError from "../errors/AppError.js";
import { env } from "../config/env.js";
import { UserRepository } from "../modules/user/user.repository.js";
import type { Role } from "../types/express.js";

// Roles allowed inside a valid token
const VALID_ROLES: Role[] = ["customer", "cateringManager", "admin"];

// Verify the JWT token from the "Authorization: Bearer <token>" header,
// then load the user from the database so that suspended accounts are
// rejected immediately (even if their token has not expired yet).
// On success it attaches req.user = { id, role } and calls next().
const authenticate = async (
  req: Request,
  _res: Response,
  next: NextFunction
) => {
  try {
    // 1. Server must have a JWT secret configured
    if (!env.JWT_SECRET) {
      return next(
        new AppError(500, "JWT_SECRET is not configured on the server")
      );
    }

    // 2. Read token from Authorization header
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return next(
        new AppError(401, "You are not logged in. Please log in first.")
      );
    }

    const token = authHeader.split(" ")[1];

    // 3. Verify the token signature and expiry
    let decoded: string | jwt.JwtPayload;

    try {
      decoded = jwt.verify(token, env.JWT_SECRET);
    } catch {
      return next(
        new AppError(401, "Invalid or expired token. Please log in again.")
      );
    }

    // Token must be an object with a valid id and role
    if (
      typeof decoded !== "object" ||
      !decoded ||
      typeof decoded.id !== "string" ||
      !ObjectId.isValid(decoded.id) ||
      !decoded.role ||
      !VALID_ROLES.includes(decoded.role as Role)
    ) {
      return next(new AppError(401, "Invalid token. Please log in again."));
    }

    // 4. Load the user: deleted or suspended accounts are rejected here,
    //    and the role always comes from the database (changes apply
    //    immediately, without waiting for the token to expire)
    const user = await UserRepository.findUserById(decoded.id);

    if (!user) {
      return next(
        new AppError(401, "Account no longer exists. Please log in again.")
      );
    }

    if (!user.isActive) {
      return next(new AppError(403, "Your account has been suspended"));
    }

    // 5. Attach the authenticated user to the request
    req.user = { id: decoded.id, role: user.role };

    next();
  } catch (error) {
    // Unexpected database errors go to the global error handler
    next(error);
  }
};

export default authenticate;
