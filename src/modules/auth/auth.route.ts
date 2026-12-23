
import { Router } from "express";
import { AuthController } from "./auth.controller.js";
import authenticate from "../../middlewares/authenticate.js";

const router = Router();

// Public routes
router.post("/register", AuthController.register);
router.post("/login", AuthController.login);

// Logged-in user routes
router.get("/me", authenticate, AuthController.getMe);
router.patch("/me", authenticate, AuthController.updateMe);
router.post("/logout", authenticate, AuthController.logout);

export default router;
