import { Router } from "express";
import { RevenueController } from "./revenue.controller.js";

// Reuse the existing custom JWT authentication
import authenticate from "../../middlewares/authenticate.js";

import authorize from "../../middlewares/authorize.js";

const router = Router();

// Every route here is admin-only:
// customers and catering managers must never see all managers' revenue.
router.get(
  "/managers",
  authenticate,
  authorize("admin"),
  RevenueController.getManagerRevenue
);

router.get(
  "/managers/:managerId",
  authenticate,
  authorize("admin"),
  RevenueController.getManagerRevenueDetail
);

export default router;
