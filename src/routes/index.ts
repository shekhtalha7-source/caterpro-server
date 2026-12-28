
import { Router } from "express";
import categoryRouter from "../modules/category/category.route.js";
import packageRouter from "../modules/package/package.route.js";
import bookingRouter from "../modules/booking/booking.route.js";
import paymentRouter from "../modules/payment/payment.route.js";
import reviewRouter from "../modules/review/review.route.js";
import authRouter from "../modules/auth/auth.route.js";
import userRouter from "../modules/user/user.route.js";
import activityRouter from "../modules/activity/activity.route.js";
import menuRouter from "../modules/menu/menu.route.js";
import favoriteRouter from "../modules/favorite/favorite.route.js";
import aiRouter from "../modules/ai/ai.route.js";
import revenueRouter from "../modules/revenue/revenue.route.js";

const router = Router();

// Auth Routes
router.use("/auth", authRouter);

// User Management Routes (admin only)
router.use("/users", userRouter);

// Category Routes
router.use("/categories", categoryRouter);

// Package Routes
router.use("/packages", packageRouter);

// Booking Routes
router.use("/bookings", bookingRouter);

// Payment Routes
router.use("/payments", paymentRouter);

// Review Routes
router.use("/reviews", reviewRouter);

// Activity Routes (admin only)
router.use("/activities", activityRouter);

// Menu Routes (cateringManager / admin)
router.use("/menus", menuRouter);

// NEW: Favorite Routes (customer only)
router.use("/favorites", favoriteRouter);

// AI Catering Assistant Routes
router.use("/ai", aiRouter);

// Admin-only Manager Revenue reporting Routes
router.use("/revenue", revenueRouter);

export default router;
