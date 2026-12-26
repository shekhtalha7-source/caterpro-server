
import type { NextFunction, Request, Response } from "express";
import { ObjectId } from "mongodb";
import jwt from "jsonwebtoken";

import AppError from "../errors/AppError.js";
import { env } from "../config/env.js";
import { UserRepository } from "../modules/user/user.repository.js";
import type { Role } from "../types/express.js";

// NEW: Shared cookie name
import { AUTH_COOKIE_NAME } from "../config/auth-cookie.js";

// Roles allowed inside a valid token
const VALID_ROLES: Role[] = [
  "customer",
  "cateringManager",
  "admin",
];

// NEW: Read JWT from Cookie without requiring cookie-parser
const getTokenFromCookie = (req: Request): string | null => {
  const cookieHeader = req.headers.cookie;

  if (!cookieHeader) {
    return null;
  }

  const cookies = cookieHeader.split(";");

  const authCookie = cookies.find((cookie) => {
    return cookie.trim().startsWith(`${AUTH_COOKIE_NAME}=`);
  });

  if (!authCookie) {
    return null;
  }

  const token = authCookie.trim().slice(
    AUTH_COOKIE_NAME.length + 1
  );

  if (!token) {
    return null;
  }

  try {
    return decodeURIComponent(token);
  } catch {
    return null;
  }
};

// NEW: Read JWT from Cookie first, then Bearer header
const getToken = (req: Request): string | null => {
  const cookieToken = getTokenFromCookie(req);

  if (cookieToken) {
    return cookieToken;
  }

  // UPDATED: Temporary backward compatibility
  const authHeader = req.headers.authorization;

  if (authHeader?.startsWith("Bearer ")) {
    const bearerToken = authHeader.slice(7).trim();

    return bearerToken || null;
  }

  return null;
};

// UPDATED: Cookie-based JWT authentication
const authenticate = async (
  req: Request,
  _res: Response,
  next: NextFunction
) => {
  try {
    // 1. Server must have a JWT secret configured
    if (!env.JWT_SECRET) {
      return next(
        new AppError(
          500,
          "JWT_SECRET is not configured on the server"
        )
      );
    }

    // 2. Read JWT from Cookie or Authorization header
    const token = getToken(req);

    if (!token) {
      return next(
        new AppError(
          401,
          "You are not logged in. Please log in first."
        )
      );
    }

    // 3. Verify the token signature and expiry
    let decoded: string | jwt.JwtPayload;

    try {
      decoded = jwt.verify(token, env.JWT_SECRET);
    } catch {
      return next(
        new AppError(
          401,
          "Invalid or expired token. Please log in again."
        )
      );
    }

    // 4. Validate token payload
    if (
      typeof decoded !== "object" ||
      !decoded ||
      typeof decoded.id !== "string" ||
      !ObjectId.isValid(decoded.id) ||
      !decoded.role ||
      !VALID_ROLES.includes(decoded.role as Role)
    ) {
      return next(
        new AppError(
          401,
          "Invalid token. Please log in again."
        )
      );
    }

    // 5. Load the user from MongoDB
    const user = await UserRepository.findUserById(decoded.id);

    if (!user) {
      return next(
        new AppError(
          401,
          "Account no longer exists. Please log in again."
        )
      );
    }

    // 6. Reject suspended accounts
    if (!user.isActive) {
      return next(
        new AppError(
          403,
          "Your account has been suspended"
        )
      );
    }

    // 7. Catering Managers need Admin approval
    if (
      user.role === "cateringManager" &&
      !user.isApproved
    ) {
      return next(
        new AppError(
          403,
          "Your account is awaiting admin approval"
        )
      );
    }

    // 8. Attach authenticated user to request
    // UPDATED: Role always comes from MongoDB
    req.user = {
      id: decoded.id,
      role: user.role,
    };

    next();
  } catch (error) {
    next(error);
  }
};

export default authenticate;
