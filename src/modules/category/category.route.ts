
import { Router } from "express";
import { CategoryController } from "./category.controller.js";

const router = Router();

// GET Routes
router.get("/statistics", CategoryController.getCategoryStatistics);
router.get("/active", CategoryController.getActiveCategories);
router.get("/", CategoryController.getAllCategories);
router.get("/:slug", CategoryController.getCategoryBySlug);

// POST Route
router.post("/", CategoryController.createCategory);

// PATCH Route
router.patch("/:slug", CategoryController.updateCategory);

// DELETE Route
router.delete("/:slug", CategoryController.deleteCategory);

export default router;
