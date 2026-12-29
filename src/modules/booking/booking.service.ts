import { ObjectId } from "mongodb";
import AppError from "../../errors/AppError.js";
import { BookingRepository } from "./booking.repository.js";
import type {
  BookingStatus,
  CreateBookingInput,
  IBooking,
} from "./booking.interface.js";
import { PackageRepository } from "../package/package.repository.js";
import { ActivityService } from "../activity/activity.service.js";
import type { AuthUser } from "../../types/express.js";
import { UserRepository } from "../user/user.repository.js";
import { PaymentRepository } from "../payment/payment.repository.js";

// All allowed booking statuses
const VALID_STATUSES: BookingStatus[] = [
  "pending",
  "confirmed",
  "rejected",
  "preparation",
  "in_progress",
  "completed",
];

// NEW: Allowed Manager status transitions
const MANAGER_STATUS_TRANSITIONS: Partial<
  Record<BookingStatus, BookingStatus[]>
> = {
  pending: ["confirmed", "rejected"],
  confirmed: ["preparation"],
  preparation: ["in_progress"],
  in_progress: ["completed"],
};

// Validate customer booking input
const validateBookingInput = (payload: CreateBookingInput) => {
  if (
    !payload.packageSlug ||
    typeof payload.packageSlug !== "string" ||
    !payload.packageSlug.trim()
  ) {
    throw new AppError(400, "Package slug is required");
  }

  if (
    !Number.isSafeInteger(payload.guestCount) ||
    payload.guestCount < 1
  ) {
    throw new AppError(400, "Guest count must be a positive integer");
  }

  const eventDate = new Date(payload.eventDate);

  if (Number.isNaN(eventDate.getTime())) {
    throw new AppError(400, "Invalid event date");
  }

  const now = new Date();

  const eventDay = Date.UTC(
    eventDate.getUTCFullYear(),
    eventDate.getUTCMonth(),
    eventDate.getUTCDate()
  );

  const todayLocal = Date.UTC(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  );

  if (eventDay < todayLocal) {
    throw new AppError(400, "Event date cannot be in the past");
  }

  if (
    !payload.eventLocation ||
    typeof payload.eventLocation.address !== "string" ||
    !payload.eventLocation.address.trim()
  ) {
    throw new AppError(400, "Event address is required");
  }

  if (
    typeof payload.eventLocation.city !== "string" ||
    !payload.eventLocation.city.trim()
  ) {
    throw new AppError(400, "Event city is required");
  }

  return eventDate;
};

// 1. Create Booking
const createBooking = async (
  customerId: string,
  payload: CreateBookingInput,
  actor?: AuthUser
) => {
  const eventDate = validateBookingInput(payload);

  const packageSlug = payload.packageSlug.trim().toLowerCase();

  const packageData =
    await PackageRepository.findPackageBySlug(packageSlug);

  if (!packageData) {
    throw new AppError(404, "Package not found");
  }

  if (!packageData.isAvailable) {
    throw new AppError(400, "This package is not available for booking");
  }

  const packageId = packageData._id;

  if (!packageId) {
    throw new AppError(500, "Package data is incomplete");
  }

  const totalAmount = packageData.pricePerPerson * payload.guestCount;
  const now = new Date();

  const booking: IBooking = {
    customerId,
    managerId: packageData.managerId,
    packageId,
    packageName: packageData.name,
    pricePerPerson: packageData.pricePerPerson,
    guestCount: payload.guestCount,
    totalAmount,
    eventDate,
    eventLocation: {
      address: payload.eventLocation.address.trim(),
      city: payload.eventLocation.city.trim(),
    },
    status: "pending",
    createdAt: now,
    updatedAt: now,
  };

  if (
    typeof payload.eventLocation.additionalDetails === "string" &&
    payload.eventLocation.additionalDetails.trim()
  ) {
    booking.eventLocation.additionalDetails =
      payload.eventLocation.additionalDetails.trim();
  }

  if (
    typeof payload.specialRequirements === "string" &&
    payload.specialRequirements.trim()
  ) {
    booking.specialRequirements = payload.specialRequirements.trim();
  }

  const result = await BookingRepository.createBooking(booking);

  if (actor) {
    await ActivityService.logActivity({
      actorId: actor.id,
      actorRole: actor.role,
      action: "BOOKING_CREATED",
      entityType: "booking",
      entityId: result.insertedId,
      description: `Created booking for package ${booking.packageName}`,
    });
  }

  return { _id: result.insertedId, ...booking };
};

// 2. Get My Bookings
const getMyBookings = async (customerId: string) => {
  return BookingRepository.findBookingsByCustomer(customerId);
};

// 3. Get Manager Bookings

const getManagerBookings = async (managerId: string) => {
  const bookings =
    await BookingRepository.findBookingsByManager(managerId);

  const bookingsWithDetails = await Promise.all(
    bookings.map(async (booking) => {
      const [customer, payment] = await Promise.all([
        UserRepository.findUserById(booking.customerId),
        PaymentRepository.findPaymentByBookingId(
          booking._id!.toString()
        ),
      ]);

      return {
        ...booking,

        customer: customer
          ? {
              name: customer.name,
              email: customer.email,
              phone: customer.phone,
              address: customer.address,
            }
          : null,

        payment: payment
          ? {
              status: payment.status,
              amount: payment.amount,
              currency: payment.currency,
              gateway: payment.gateway,
              paidAt: payment.paidAt ?? null,
              transactionId: payment.transactionId ?? null,
            }
          : null,

        paymentStatus: payment?.status ?? "unpaid",
        paidAmount:
          payment?.status === "paid" ? payment.amount : 0,
      };
    })
  );

  return bookingsWithDetails;
};


// 4. Get All Bookings
const getAllBookings = async () => {
  return BookingRepository.findAllBookings();
};

// 5. Get Booking By ID
const getBookingById = async (id: string, user: AuthUser) => {
  if (!ObjectId.isValid(id)) {
    throw new AppError(400, "Invalid booking ID");
  }

  const booking = await BookingRepository.findBookingById(id);

  if (!booking) {
    throw new AppError(404, "Booking not found");
  }

  const isOwner = booking.customerId === user.id;
  const isPackageManager = booking.managerId === user.id;
  const isAdmin = user.role === "admin";

  if (!isAdmin && !isOwner && !isPackageManager) {
    throw new AppError(403, "You are not allowed to view this booking");
  }

  return booking;
};

// 6. Update Booking Status
const updateBookingStatus = async (
  id: string,
  user: AuthUser,
  newStatus: BookingStatus
) => {
  if (!ObjectId.isValid(id)) {
    throw new AppError(400, "Invalid booking ID");
  }

  if (!VALID_STATUSES.includes(newStatus)) {
    throw new AppError(400, "Invalid booking status");
  }

  if (user.role !== "admin" && user.role !== "cateringManager") {
    throw new AppError(403, "You are not allowed to update booking status");
  }

  const booking = await BookingRepository.findBookingById(id);

  if (!booking) {
    throw new AppError(404, "Booking not found");
  }

  // Manager permission and transition checks
  if (user.role === "cateringManager") {
    if (booking.managerId !== user.id) {
      throw new AppError(403, "You cannot update this booking");
    }

    const allowedNextStatuses =
      MANAGER_STATUS_TRANSITIONS[booking.status] || [];

    if (!allowedNextStatuses.includes(newStatus)) {
      throw new AppError(
        409,
        `Cannot change booking status from ${booking.status} to ${newStatus}`
      );
    }
  }

  // Admin cannot change a completed booking
  if (user.role === "admin" && booking.status === "completed") {
    throw new AppError(
      409,
      "Booking is already completed and cannot be changed"
    );
  }

  // UPDATED: Atomic Manager status update
  const updatedBooking =
    user.role === "cateringManager"
      ? await BookingRepository.updateManagerBookingStatus(
          id,
          user.id,
          booking.status,
          newStatus
        )
      : await BookingRepository.updateBookingStatus(
          id,
          booking.status,
          newStatus
        );

  if (!updatedBooking) {
    const current = await BookingRepository.findBookingById(id);

    if (!current) {
      throw new AppError(404, "Booking not found");
    }

    throw new AppError(
      409,
      "This booking was updated by someone else. Please refresh and try again"
    );
  }

  // Activity Logging
  if (booking.status !== newStatus && updatedBooking._id) {
    await ActivityService.logActivity({
      actorId: user.id,
      actorRole: user.role,
      action:
        newStatus === "confirmed"
          ? "BOOKING_CONFIRMED"
          : "BOOKING_STATUS_CHANGED",
      entityType: "booking",
      entityId: updatedBooking._id,
      description:
        newStatus === "confirmed"
          ? `Confirmed booking for package ${updatedBooking.packageName}`
          : `Updated booking status for ${updatedBooking.packageName} from ${booking.status} to ${newStatus}`,
    });
  }

  return updatedBooking;
};

// 7. Cancel Customer's Own Pending Booking
const cancelBooking = async (id: string, user: AuthUser) => {
  if (!ObjectId.isValid(id)) {
    throw new AppError(400, "Invalid booking ID");
  }

  if (user.role !== "customer") {
    throw new AppError(403, "Only customers can cancel bookings");
  }

  const booking = await BookingRepository.findBookingById(id);

  if (!booking) {
    throw new AppError(404, "Booking not found");
  }

  if (booking.customerId !== user.id) {
    throw new AppError(403, "You cannot cancel this booking");
  }

  if (booking.status !== "pending") {
    throw new AppError(409, "Only pending bookings can be cancelled");
  }

  const cancelledBooking =
    await BookingRepository.cancelCustomerBooking(id, user.id);

  if (!cancelledBooking) {
    throw new AppError(
      409,
      "Booking is no longer pending. Please refresh and try again"
    );
  }

  await ActivityService.logActivity({
    actorId: user.id,
    actorRole: user.role,
    action: "BOOKING_CANCELLED",
    entityType: "booking",
    entityId: cancelledBooking._id!,
    description: `Customer cancelled booking for ${cancelledBooking.packageName}`,
  });

  return cancelledBooking;
};

export const BookingService = {
  createBooking,
  getMyBookings,
  getManagerBookings,
  getAllBookings,
  getBookingById,
  updateBookingStatus,
  cancelBooking,
};