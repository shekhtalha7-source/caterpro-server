
import type { PublicUser } from "../user/user.interface.js";

// Public registration input.
// role may appear in the body but is forced to "customer" by the service.
export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  role?: string;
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
