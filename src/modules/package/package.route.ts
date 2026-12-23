
import { Router } from "express";
import { PackageController } from "./package.controller.js";
import authenticate from "../../middlewares/authenticate.js";
import authorize from "../../middlewares/authorize.js";

const router = Router();

// Public GET Routes (registered before "/:slug")
router.get("/", PackageController.getAllPackages);
router.get("/available", PackageController.getAvailablePackages);
router.get("/latest", PackageController.getLatestPackages);
router.get("/limited", PackageController.getLimitedPackages);
router.get("/search", PackageController.searchPackages);
router.get("/search/paginated", PackageController.searchPackagesWithPagination);
router.get("/paginated", PackageController.getPackagesWithPagination);
router.get("/category/:categoryId", PackageController.getPackagesByCategory);

// Package statistics (admin only)
router.get(
  "/statistics",
  authenticate,
  authorize("admin"),
  PackageController.getPackageStatistics
);

// Manager's own packages (login required)
router.get(
  "/manager",
  authenticate,
  authorize("cateringManager"),
  PackageController.getPackagesByManager
);

// Package details by slug
router.get("/:slug", PackageController.getPackageBySlug);

// Manager-only write operations
router.post(
  "/",
  authenticate,
  authorize("cateringManager"),
  PackageController.createPackage
);

router.patch(
  "/:slug",
  authenticate,
  authorize("cateringManager"),
  PackageController.updatePackage
);

// Soft delete: makes the package unavailable
router.delete(
  "/:slug",
  authenticate,
  authorize("cateringManager"),
  PackageController.deletePackage
);

export default router;
