
import { Router } from "express";
import { ActivityController } from "./activity.controller.js";

// UPDATED: Custom JWT authentication
import authenticate from "../../middlewares/authenticate.js";

import authorize from "../../middlewares/authorize.js";

const router = Router();

// Admin-only read routes
router.get(
  "/statistics",
  authenticate, // UPDATED
  authorize("admin"),
  ActivityController.getActivityStatistics
);

router.get(
  "/",
  authenticate, // UPDATED
  authorize("admin"),
  ActivityController.getActivities
);

export default router;
