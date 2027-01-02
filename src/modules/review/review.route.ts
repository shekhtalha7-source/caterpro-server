
import { Router } from "express";
import { ReviewController } from "./review.controller.js";
import authenticateBetterAuth from "../../middlewares/authenticateBetterAuth.js";
import authorize from "../../middlewares/authorize.js";

const router = Router();

// 1. Customer creates a review
router.post(
  "/",
  authenticateBetterAuth,
  authorize("customer"),
  ReviewController.createReview
);

// 2. Customer gets own reviews
router.get(
  "/my-reviews",
  authenticateBetterAuth,
  authorize("customer"),
  ReviewController.getMyReviews
);

// 3. Anyone can see package reviews
router.get(
  "/package/:slug",
  ReviewController.getPackageReviews
);

// 3.1 Public homepage reviews (latest 6)
router.get("/latest", ReviewController.getLatestReviews);

// 4. Manager sees reviews of own packages
router.get(
  "/manager-reviews",
  authenticateBetterAuth,
  authorize("cateringManager"),
  ReviewController.getManagerReviews
);

// 5. Get individual review
router.get(
  "/:id",
  authenticateBetterAuth,
  authorize("customer", "cateringManager", "admin"),
  ReviewController.getReviewById
);

// 6. Update review
router.patch(
  "/:id",
  authenticateBetterAuth,
  authorize("customer", "admin"),
  ReviewController.updateReview
);

// 7. Delete review
router.delete(
  "/:id",
  authenticateBetterAuth,
  authorize("customer", "admin"),
  ReviewController.deleteReview
);

export default router;
