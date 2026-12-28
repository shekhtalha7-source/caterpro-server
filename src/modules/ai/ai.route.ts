import { Router } from "express";

import { AIController } from "./ai.controller.js";
import  authenticateBetterAuth  from "../../middlewares/authenticateBetterAuth.js";

const router = Router();

// POST /api/ai/chat
router.post(
  "/chat",
  authenticateBetterAuth,
  AIController.chat
);

export default router;