
import { Router } from "express";
import { ReviewController } from "./review.controller.js";
import authenticate from "../../middlewares/authenticate.js";
import authorize from "../../middlewares/authorize.js";

const router = Router();

// Customer reviews a completed and paid booking
router.post(
  "/",
  authenticate,
  authorize("customer"),
  ReviewController.createReview
);

// Specific routes before "/:id"
router.get(
  "/my-reviews",
  authenticate,
  authorize("customer"),
  ReviewController.getMyReviews
);

// Public: everyone can read the reviews of a package
router.get("/package/:slug", ReviewController.getPackageReviews);

router.get(
  "/manager-reviews",
  authenticate,
  authorize("cateringManager"),
  ReviewController.getManagerReviews
);

// Review details (owner, package manager or admin)
router.get(
  "/:id",
  authenticate,
  authorize("customer", "cateringManager", "admin"),
  ReviewController.getReviewById
);

// Only the review's owner (or an admin) can change or delete it
router.patch(
  "/:id",
  authenticate,
  authorize("customer", "admin"),
  ReviewController.updateReview
);

router.delete(
  "/:id",
  authenticate,
  authorize("customer", "admin"),
  ReviewController.deleteReview
);

export default router;
