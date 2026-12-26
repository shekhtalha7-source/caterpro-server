
import type { NextFunction, Request, Response } from "express";
import { ObjectId } from "mongodb";
import { fromNodeHeaders } from "better-auth/node";

import AppError from "../errors/AppError.js";
import { auth } from "../config/auth.js";
import { UserRepository } from "../modules/user/user.repository.js";

const authenticateBetterAuth = async (
  req: Request,
  _res: Response,
  next: NextFunction
) => {
  try {
    // 1. Better Auth session verify
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!session?.user) {
      return next(
        new AppError(401, "You are not logged in. Please log in first.")
      );
    }

    // 2. Validate user ID
    const userId = session.user.id;

    if (!ObjectId.isValid(userId)) {
      return next(new AppError(401, "Invalid user session."));
    }

    // 3. Get latest user data from MongoDB
    const user = await UserRepository.findUserById(userId);

    if (!user) {
      return next(new AppError(401, "Account no longer exists."));
    }

    // 4. Check account status
    if (!user.isActive) {
      return next(new AppError(403, "Your account has been suspended."));
    }

    // 5. Check catering manager approval
    if (user.role === "cateringManager" && !user.isApproved) {
      return next(
        new AppError(403, "Your account is awaiting admin approval.")
      );
    }

    // 6. Attach verified database user
    req.user = {
      id: userId,
      role: user.role,
    };

    next();
  } catch (error) {
    next(error);
  }
};

export default authenticateBetterAuth;
