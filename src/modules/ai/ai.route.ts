import { Router } from "express";

import { AIController } from "./ai.controller.js";
import authenticate from "../../middlewares/authenticate.js";

const router = Router();

// POST /api/ai/chat
router.post(
  "/chat",
  authenticate,
  AIController.chat
);

export default router;