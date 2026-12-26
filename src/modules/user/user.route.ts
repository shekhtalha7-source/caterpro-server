
import { Router } from "express";
import { UserController } from "./user.controller.js";

// UPDATED: Custom JWT authentication
import authenticate from "../../middlewares/authenticate.js";

import authorize from "../../middlewares/authorize.js";

const router = Router();

// Every route here is admin-only
router.get(
  "/",
  authenticate, // UPDATED
  authorize("admin"),
  UserController.listUsers
);

router.post(
  "/",
  authenticate, // UPDATED
  authorize("admin"),
  UserController.createUser
);

// Catering manager approval workflow
router.patch(
  "/:id/approve",
  authenticate, // UPDATED
  authorize("admin"),
  UserController.approveUser
);

router.patch(
  "/:id/reject",
  authenticate, // UPDATED
  authorize("admin"),
  UserController.rejectUser
);

// Account suspension / activation
router.patch(
  "/:id/suspend",
  authenticate, // UPDATED
  authorize("admin"),
  UserController.suspendUser
);

router.patch(
  "/:id/activate",
  authenticate, // UPDATED
  authorize("admin"),
  UserController.activateUser
);

// Role assignment (the protected way to create another admin)
router.patch(
  "/:id/role",
  authenticate, // UPDATED
  authorize("admin"),
  UserController.changeRole
);

export default router;
