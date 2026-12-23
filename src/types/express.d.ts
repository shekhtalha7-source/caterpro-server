// Shared authentication types + Express Request augmentation
// This lets every controller use req.user.id and req.user.role safely.

// User roles used across the application
export type Role = "customer" | "cateringManager" | "admin";

// The user object attached to the request after JWT verification
export interface AuthUser {
  id: string;
  role: Role;
}

declare global {
  namespace Express {
    interface Request {
      // Set by the authenticate middleware. Always present on protected routes.
      user: AuthUser;
    }
  }
}
