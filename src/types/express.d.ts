
// Shared authentication types + Express Request augmentation

export type Role = "customer" | "cateringManager" | "admin";

export interface AuthUser {
  id: string;
  role: Role;
}

declare global {
  namespace Express {
    interface Request {
      // Set by authentication middleware on protected routes.
      user: AuthUser;
    }
  }
}
