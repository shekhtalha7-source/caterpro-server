import type { NextFunction, Request, Response } from "express";
import AppError from "../errors/AppError.js";
import type { Role } from "../types/express.js";

// Restrict a route to specific roles.
// Usage: router.post("/", authenticate, authorize("cateringManager"), handler)
const authorize = (...allowedRoles: Role[]) => {
  return (req: Request, _res: Response, next: NextFunction) => {
    // authenticate middleware must run first
    if (!req.user) {
      return next(
        new AppError(401, "You are not logged in. Please log in first.")
      );
    }

    // Check the user's role against the allowed roles
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(403, "You are not allowed to perform this action")
      );
    }

    next();
  };
};

export default authorize;
