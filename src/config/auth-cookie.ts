
import type { CookieOptions } from "express";

// NEW: Shared JWT cookie name
export const AUTH_COOKIE_NAME = "caterpro_token";

// NEW: Cookie configuration
export const authCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",

  // UPDATED: Production-এ separate frontend/backend domain
  // support করার জন্য SameSite=None.
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",

  path: "/",
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
};
