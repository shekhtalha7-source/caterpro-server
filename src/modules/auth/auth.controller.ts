
import type { Request, Response } from "express";

import { AuthService } from "./auth.service.js";
import sendResponse from "../../utils/sendResponse.js";

import {
  AUTH_COOKIE_NAME,
  authCookieOptions,
} from "../../config/auth-cookie.js";

// 1. Public registration (Customer / Catering Manager)
const register = async (
  req: Request,
  res: Response
) => {
  const result = await AuthService.register(req.body);

  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: "Registration successful. Please login.",
    data: {
      user: result.user,
    },
  });
};

// 2. Admin registration (Security Code protected)
const registerInitialAdmin = async (
  req: Request,
  res: Response
) => {
  const result = await AuthService.registerInitialAdmin(req.body);

  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: "Admin registration successful. Please login.",
    data: {
      user: result.user,
    },
  });
};

// 3. Login
const login = async (
  req: Request,
  res: Response
) => {
  const result = await AuthService.login(req.body);

  // Store JWT in an HttpOnly cookie.
  res.cookie(
    AUTH_COOKIE_NAME,
    result.token,
    authCookieOptions
  );

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Login successful",
    data: {
      user: result.user,
    },
  });
};

// 4. Current user profile
const getMe = async (
  req: Request,
  res: Response
) => {
  const user = await AuthService.getMe(req.user.id);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Profile retrieved successfully",
    data: user,
  });
};

// 5. Update current user profile
const updateMe = async (
  req: Request,
  res: Response
) => {
  const user = await AuthService.updateMe(
    req.user.id,
    req.body
  );

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Profile updated successfully",
    data: user,
  });
};

// 6. Change current user password
const changePassword = async (
  req: Request,
  res: Response
) => {
  const result = await AuthService.changePassword(
    req.user.id,
    req.body
  );

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Password changed successfully",
    data: result,
  });
};

// 7. Request email change
const requestEmailChange = async (
  req: Request,
  res: Response
) => {
  const result = await AuthService.requestEmailChange(
    req.user.id,
    req.body
  );

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: result.message,
    data: {
      expiresAt: result.expiresAt,
    },
  });
};

// 8. Verify email change
const verifyEmailChange = async (
  req: Request,
  res: Response
) => {
  const result = await AuthService.verifyEmailChange(req.body);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: result.message,
  });
};

// 9. Logout
const logout = async (
  _req: Request,
  res: Response
) => {
  await AuthService.logout();

  res.clearCookie(
    AUTH_COOKIE_NAME,
    authCookieOptions
  );

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Logged out successfully",
  });
};

export const AuthController = {
  register,
  registerInitialAdmin,
  login,
  getMe,
  updateMe,
  changePassword,
  requestEmailChange,
  verifyEmailChange,
  logout,
};
