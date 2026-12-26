
import { Router } from "express";
import { BookingController } from "./booking.controller.js";

// UPDATED: Custom JWT authentication
import authenticate from "../../middlewares/authenticate.js";

import authorize from "../../middlewares/authorize.js";

const router = Router();

// Customer creates a booking (package is selected by slug)
router.post(
  "/",
  authenticate, // UPDATED
  authorize("customer"),
  BookingController.createBooking
);

// Specific routes before "/:id"

// Customer: own bookings
router.get(
  "/my-bookings",
  authenticate, // UPDATED
  authorize("customer"),
  BookingController.getMyBookings
);

// Catering Manager: assigned bookings
router.get(
  "/manager-bookings",
  authenticate, // UPDATED
  authorize("cateringManager"),
  BookingController.getManagerBookings
);

// Admin: all bookings
router.get(
  "/",
  authenticate, // UPDATED
  authorize("admin"),
  BookingController.getAllBookings
);

// Booking details (ownership checked in service)
router.get(
  "/:id",
  authenticate, // UPDATED
  authorize("customer", "cateringManager", "admin"),
  BookingController.getBookingById
);

// Status update (owning manager or admin)
router.patch(
  "/:id/status",
  authenticate, // UPDATED
  authorize("cateringManager", "admin"),
  BookingController.updateBookingStatus
);

// Customer: cancel own pending booking only
router.patch(
  "/:id/cancel",
  authenticate, // UPDATED
  authorize("customer"),
  BookingController.cancelBooking
);

export default router;
