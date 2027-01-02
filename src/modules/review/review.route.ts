
import { Router } from "express";
import { ReviewController } from "./review.controller.js";

import authorize from "../../middlewares/authorize.js";
import authenticate from "../../middlewares/authenticate.js";

const router = Router();

// 1. Customer creates a review
router.post(
  "/",
 authenticate,
  authorize("customer"),
  ReviewController.createReview
);

// 2. Customer gets own reviews
router.get(
  "/my-reviews",
  authenticate,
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
  authenticate,
  authorize("cateringManager"),
  ReviewController.getManagerReviews
);

// 5. Get individual review
router.get(
  "/:id",
  authenticate,
  authorize("customer", "cateringManager", "admin"),
  ReviewController.getReviewById
);

// 6. Update review
router.patch(
  "/:id",
 authenticate,
  authorize("customer", "admin"),
  ReviewController.updateReview
);

// 7. Delete review
router.delete(
  "/:id",
  authenticate,
  authorize("customer", "admin"),
  ReviewController.deleteReview
);

export default router;
