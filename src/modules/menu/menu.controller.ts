import type { Request, Response } from "express";
import { MenuService } from "./menu.service.js";
import sendResponse from "../../utils/sendResponse.js";

// 1. Create menu (logged-in catering manager)
const createMenu = async (req: Request, res: Response) => {
  const menu = await MenuService.createMenu(req.user, req.body);

  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: "Menu created successfully",
    data: menu,
  });
};

// 2. Get logged-in manager's menus
const getMyMenus = async (req: Request, res: Response) => {
  const menus = await MenuService.getMyMenus(req.user);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Menus retrieved successfully",
    data: menus,
  });
};

// 3. Get menu by ID (owning manager or admin)
const getMenuById = async (
  req: Request<{ id: string }>,
  res: Response
) => {
  const menu = await MenuService.getMenuById(req.params.id, req.user);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Menu retrieved successfully",
    data: menu,
  });
};

// 4. Update menu (owning manager or admin)
const updateMenu = async (
  req: Request<{ id: string }>,
  res: Response
) => {
  const menu = await MenuService.updateMenu(
    req.params.id,
    req.user,
    req.body
  );

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Menu updated successfully",
    data: menu,
  });
};

// 5. Activate / deactivate menu (owning manager or admin)
const updateMenuStatus = async (
  req: Request<{ id: string }>,
  res: Response
) => {
  const menu = await MenuService.updateMenuStatus(
    req.params.id,
    req.user,
    req.body
  );

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Menu status updated successfully",
    data: menu,
  });
};

// 6. Delete menu (owning manager or admin)
const deleteMenu = async (
  req: Request<{ id: string }>,
  res: Response
) => {
  const menu = await MenuService.deleteMenu(req.params.id, req.user);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Menu deleted successfully",
    data: menu,
  });
};

export const MenuController = {
  createMenu,
  getMyMenus,
  getMenuById,
  updateMenu,
  updateMenuStatus,
  deleteMenu,
};
