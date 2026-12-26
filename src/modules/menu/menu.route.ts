import { Router } from "express";
import { MenuController } from "./menu.controller.js";
import authenticate from "../../middlewares/authenticate.js";
import authorize from "../../middlewares/authorize.js";

const router = Router();

// Create a menu (cateringManager only)
router.post(
  "/",
  authenticate,
  authorize("cateringManager"),
  MenuController.createMenu
);

// Specific route before "/:id"
router.get(
  "/my-menus",
  authenticate,
  authorize("cateringManager"),
  MenuController.getMyMenus
);

// Menu details by ID (owning manager or admin)
router.get(
  "/:id",
  authenticate,
  authorize("cateringManager", "admin"),
  MenuController.getMenuById
);

// Activate / deactivate menu (owning manager or admin)
router.patch(
  "/:id/status",
  authenticate,
  authorize("cateringManager", "admin"),
  MenuController.updateMenuStatus
);

// Update menu (owning manager or admin)
router.patch(
  "/:id",
  authenticate,
  authorize("cateringManager", "admin"),
  MenuController.updateMenu
);

// Delete menu (owning manager or admin)
router.delete(
  "/:id",
  authenticate,
  authorize("cateringManager", "admin"),
  MenuController.deleteMenu
);

export default router;
