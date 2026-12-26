
import type { Request, Response } from "express";
import { UserService } from "./user.service.js";
import sendResponse from "../../utils/sendResponse.js";

// 1, List all users (admin panel)
const listUsers = async (
  req: Request,
  res: Response
) => {
  const users = await UserService.listUsers();

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Users retrieved successfully",
    data: users,
  });
};

// 2, Create a user (customer or cateringManager only - never admin)
const createUser = async (
  req: Request,
  res: Response
) => {
  const user = await UserService.createUser(req.body, req.user);

  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: "User created successfully",
    data: user,
  });
};

// 3, Approve a catering manager
const approveUser = async (
  req: Request<{ id: string }>,
  res: Response
) => {
  const { id } = req.params;

  const user = await UserService.approveUser(id, req.user);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "User approved successfully",
    data: user,
  });
};

// 4, Reject a catering manager
const rejectUser = async (
  req: Request<{ id: string }>,
  res: Response
) => {
  const { id } = req.params;

  const user = await UserService.rejectUser(id, req.user);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "User rejected successfully",
    data: user,
  });
};

// 5, Suspend an account
const suspendUser = async (
  req: Request<{ id: string }>,
  res: Response
) => {
  const { id } = req.params;

  const user = await UserService.suspendUser(id, req.user.id, req.user);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "User suspended successfully",
    data: user,
  });
};

// 6, Activate a suspended account
const activateUser = async (
  req: Request<{ id: string }>,
  res: Response
) => {
  const { id } = req.params;

  const user = await UserService.activateUser(id, req.user);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "User activated successfully",
    data: user,
  });
};

// 7, Change a user's role
const changeRole = async (
  req: Request<{ id: string }>,
  res: Response
) => {
  const { id } = req.params;

  const user = await UserService.changeRole(
    id,
    req.user.id,
    req.body.role,
    req.user
  );

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "User role updated successfully",
    data: user,
  });
};

export const UserController = {
  listUsers,
  createUser,
  approveUser,
  rejectUser,
  suspendUser,
  activateUser,
  changeRole,
};
