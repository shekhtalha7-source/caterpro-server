
import { Router } from "express";
import { CategoryController } from "./category.controller.js";
import authorize from "../../middlewares/authorize.js";
import authenticate from "../../middlewares/authenticate.js";

const router = Router();

// GET Routes
router.get("/statistics", CategoryController.getCategoryStatistics);
router.get("/active", CategoryController.getActiveCategories);
router.get("/", CategoryController.getAllCategories);
router.get("/:slug", CategoryController.getCategoryBySlug);

// POST Route
router.post(
  "/",
  authenticate,
  authorize("admin"),
  CategoryController.createCategory
);

// PATCH Route
router.patch(
  "/:slug",
  authenticate,
  authorize("admin"),
  CategoryController.updateCategory
);

// DELETE Route
router.delete(
  "/:slug",
  authenticate,
  authorize("admin"),
  CategoryController.deleteCategory
);

export default router;
