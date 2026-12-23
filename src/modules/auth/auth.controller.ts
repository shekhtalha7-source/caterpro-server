
import type { Request, Response } from "express";
import { AuthService } from "./auth.service.js";
import sendResponse from "../../utils/sendResponse.js";

// 1, Register (public - always a customer account)
const register = async (
  req: Request,
  res: Response
) => {
  const result = await AuthService.register(req.body);

  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: "Registration successful",
    data: result,
  });
};

// 2, Login
const login = async (
  req: Request,
  res: Response
) => {
  const result = await AuthService.login(req.body);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Login successful",
    data: result,
  });
};

// 3, Current user profile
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

// 4, Update current user profile (PATCH /me - id comes only from the JWT)
const updateMe = async (
  req: Request,
  res: Response
) => {
  const user = await AuthService.updateMe(req.user.id, req.body);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Profile updated successfully",
    data: user,
  });
};

// 5, Logout (client-side token removal - see auth.service comment)
const logout = async (
  req: Request,
  res: Response
) => {
  const result = await AuthService.logout();

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Logged out successfully. Delete the stored token on the client.",
    data: result,
  });
};

export const AuthController = {
  register,
  login,
  getMe,
  updateMe,
  logout,
};
