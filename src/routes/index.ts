
import { Router } from "express";
import categoryRouter from "../modules/category/category.route.js";

const router = Router();

// Category Routes
router.use("/categories", categoryRouter);

export default router;
