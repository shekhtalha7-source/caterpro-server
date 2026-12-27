
import { Router } from "express";
import { AuthController } from "./auth.controller.js";
import authenticate from "../../middlewares/authenticate.js";

const router = Router();

// Public registration and login routes
router.post("/register", AuthController.register);
router.post("/login", AuthController.login);
router.post("/register-admin", AuthController.registerInitialAdmin);

// Email change verification
router.post(
  "/verify-email-change",
  AuthController.verifyEmailChange
);

// Logged-in user routes
router.get(
  "/me",
  authenticate,
  AuthController.getMe
);

router.patch(
  "/me",
  authenticate,
  AuthController.updateMe
);

router.patch(
  "/change-password",
  authenticate,
  AuthController.changePassword
);

router.post(
  "/change-email",
  authenticate,
  AuthController.requestEmailChange
);

// UPDATED: Logout does not require a valid JWT.
// It only clears the authentication cookie.
router.post(
  "/logout",
  AuthController.logout
);

export default router;
