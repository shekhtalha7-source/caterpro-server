
import type { CookieOptions } from "express";

export const AUTH_COOKIE_NAME = "caterpro_token";

// Vercel deployments require cross-site cookies.
const IS_VERCEL =
  process.env.VERCEL === "1" ||
  Boolean(process.env.VERCEL_ENV);

const IS_PRODUCTION =
  process.env.NODE_ENV === "production" || IS_VERCEL;

export const authCookieOptions: CookieOptions = {
  httpOnly: true,

  // Secure is required when SameSite=None.
  secure: IS_PRODUCTION,

  // Vercel frontend/backend cross-site communication.
  sameSite: IS_VERCEL ? "none" : "lax",

  path: "/",

  maxAge: 7 * 24 * 60 * 60 * 1000,
};
