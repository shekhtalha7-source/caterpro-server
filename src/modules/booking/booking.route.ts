
import { Router } from "express";
import { BookingController } from "./booking.controller.js";
import authenticate from "../../middlewares/authenticate.js";
import authorize from "../../middlewares/authorize.js";

const router = Router();

// Customer creates a booking (package is selected by slug)
router.post(
  "/",
  authenticate,
  authorize("customer"),
  BookingController.createBooking
);

// Specific routes before "/:id"
router.get(
  "/my-bookings",
  authenticate,
  authorize("customer"),
  BookingController.getMyBookings
);

router.get(
  "/manager-bookings",
  authenticate,
  authorize("cateringManager"),
  BookingController.getManagerBookings
);

// Admin: all bookings
router.get(
  "/",
  authenticate,
  authorize("admin"),
  BookingController.getAllBookings
);

// Booking details (customer / manager / admin - ownership checked in service)
router.get(
  "/:id",
  authenticate,
  authorize("customer", "cateringManager", "admin"),
  BookingController.getBookingById
);

// Status update (owning manager or admin)
router.patch(
  "/:id/status",
  authenticate,
  authorize("cateringManager", "admin"),
  BookingController.updateBookingStatus
);

export default router;
