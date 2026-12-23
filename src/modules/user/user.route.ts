
import { Router } from "express";
import { UserController } from "./user.controller.js";
import authenticate from "../../middlewares/authenticate.js";
import authorize from "../../middlewares/authorize.js";

const router = Router();

// Every route here is admin-only
router.get("/", authenticate, authorize("admin"), UserController.listUsers);

router.post("/", authenticate, authorize("admin"), UserController.createUser);

// Catering manager approval workflow
router.patch(
  "/:id/approve",
  authenticate,
  authorize("admin"),
  UserController.approveUser
);

router.patch(
  "/:id/reject",
  authenticate,
  authorize("admin"),
  UserController.rejectUser
);

// Account suspension / activation
router.patch(
  "/:id/suspend",
  authenticate,
  authorize("admin"),
  UserController.suspendUser
);

router.patch(
  "/:id/activate",
  authenticate,
  authorize("admin"),
  UserController.activateUser
);

// Role assignment (the protected way to create another admin)
router.patch(
  "/:id/role",
  authenticate,
  authorize("admin"),
  UserController.changeRole
);

export default router;
