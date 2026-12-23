
import { ObjectId } from "mongodb";
import AppError from "../../errors/AppError.js";
import { BookingRepository } from "./booking.repository.js";
import type {
  BookingStatus,
  CreateBookingInput,
  IBooking,
} from "./booking.interface.js";
import { PackageRepository } from "../package/package.repository.js";
import type { AuthUser } from "../../types/express.js";

// All allowed booking statuses
const VALID_STATUSES: BookingStatus[] = [
  "pending",
  "confirmed",
  "rejected",
  "preparation",
  "in_progress",
  "completed",
];

// Validate the data sent by the customer
const validateBookingInput = (payload: CreateBookingInput) => {
  // Package slug is required
  if (
    !payload.packageSlug ||
    typeof payload.packageSlug !== "string" ||
    !payload.packageSlug.trim()
  ) {
    throw new AppError(400, "Package slug is required");
  }

  // Guest count must be a positive whole number that is exactly
  // representable (isSafeInteger also rejects magnitudes like 1e20,
  // which Number.isInteger accepts but which break amount arithmetic)
  if (
    !Number.isSafeInteger(payload.guestCount) ||
    payload.guestCount < 1
  ) {
    throw new AppError(400, "Guest count must be a positive integer");
  }

  // Event date must be a real date (today or later).
  // Calendar-date comparison: a date-only value ("YYYY-MM-DD") parses at
  // UTC midnight, so its UTC calendar date is the intended day; "today"
  // is the server's local calendar date. This keeps yesterday rejected
  // and today accepted in EVERY timezone - the previous local-midnight
  // comparison wrongly rejected "today" in timezones behind UTC.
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

  // Event location needs an address and a city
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

// 1, Create Booking (only logged-in customers)
const createBooking = async (
  customerId: string,
  payload: CreateBookingInput
) => {
  // 1. Validate customer input
  const eventDate = validateBookingInput(payload);

  const packageSlug = payload.packageSlug.trim().toLowerCase();

  // 2. Find the selected package by slug
  const packageData =
    await PackageRepository.findPackageBySlug(packageSlug);

  if (!packageData) {
    throw new AppError(404, "Package not found");
  }

  // 3. Only available packages can be booked
  if (!packageData.isAvailable) {
    throw new AppError(400, "This package is not available for booking");
  }

  const packageId = packageData._id;

  if (!packageId) {
    throw new AppError(500, "Package data is incomplete");
  }

  // 4. Total amount is always calculated on the backend
  //    (pricePerPerson * guestCount) - never trust the frontend
  const totalAmount = packageData.pricePerPerson * payload.guestCount;

  const now = new Date();

  const booking: IBooking = {
    customerId,
    // Manager comes from the package owner, not from the request body
    managerId: packageData.managerId,
    packageId,
    // Snapshot of package info at booking time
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

  // Optional: extra location details
  if (
    typeof payload.eventLocation.additionalDetails === "string" &&
    payload.eventLocation.additionalDetails.trim()
  ) {
    booking.eventLocation.additionalDetails =
      payload.eventLocation.additionalDetails.trim();
  }

  // Optional: special requirements
  if (
    typeof payload.specialRequirements === "string" &&
    payload.specialRequirements.trim()
  ) {
    booking.specialRequirements = payload.specialRequirements.trim();
  }

  const result = await BookingRepository.createBooking(booking);

  return { _id: result.insertedId, ...booking };
};

// 2, Get My Bookings (customer sees only own bookings)
const getMyBookings = async (customerId: string) => {
  const bookings =
    await BookingRepository.findBookingsByCustomer(customerId);

  return bookings;
};

// 3, Get Manager Bookings (manager sees only own package bookings)
const getManagerBookings = async (managerId: string) => {
  const bookings =
    await BookingRepository.findBookingsByManager(managerId);

  return bookings;
};

// 4, Get All Bookings (admin)
const getAllBookings = async () => {
  const bookings = await BookingRepository.findAllBookings();

  return bookings;
};

// 5, Get Booking By ID (with ownership check)
const getBookingById = async (id: string, user: AuthUser) => {
  // Validate MongoDB ObjectId
  if (!ObjectId.isValid(id)) {
    throw new AppError(400, "Invalid booking ID");
  }

  const booking = await BookingRepository.findBookingById(id);

  if (!booking) {
    throw new AppError(404, "Booking not found");
  }

  // Customer sees own bookings, manager sees own package bookings, admin sees all
  const isOwner = booking.customerId === user.id;
  const isPackageManager = booking.managerId === user.id;
  const isAdmin = user.role === "admin";

  if (!isAdmin && !isOwner && !isPackageManager) {
    throw new AppError(403, "You are not allowed to view this booking");
  }

  return booking;
};

// 6, Update Booking Status (owning manager or admin only)
const updateBookingStatus = async (
  id: string,
  user: AuthUser,
  newStatus: BookingStatus
) => {
  // Validate MongoDB ObjectId
  if (!ObjectId.isValid(id)) {
    throw new AppError(400, "Invalid booking ID");
  }

  // Validate status value
  if (!VALID_STATUSES.includes(newStatus)) {
    throw new AppError(400, "Invalid booking status");
  }

  const booking = await BookingRepository.findBookingById(id);

  if (!booking) {
    throw new AppError(404, "Booking not found");
  }

  // Only the relevant manager (or an admin) can update the status
  if (user.role !== "admin" && booking.managerId !== user.id) {
    throw new AppError(403, "You cannot update this booking");
  }

  // Terminal-state protection: "completed" is the business-terminal
  // booking state. Evidence: payments are only allowed while the booking
  // is completed, and reviews only after completed + paid - reopening a
  // completed booking would break payment/booking consistency (a paid
  // booking could be moved back to an unpaid state). Re-sending the SAME
  // status stays allowed (idempotent no-op).
  // NOTE: whether "rejected" should also be terminal is a product
  // decision - it is reported, not implemented (no evidence in code).
  if (booking.status === "completed" && newStatus !== "completed") {
    throw new AppError(
      409,
      "Booking is already completed and cannot be changed"
    );
  }

  // Atomic conditional update: only succeeds if the status is still the
  // one just checked - concurrent updates can no longer overwrite
  // each other (fixes the previous find-then-update race).
  const updatedBooking = await BookingRepository.updateBookingStatus(
    id,
    booking.status,
    newStatus
  );

  if (!updatedBooking) {
    // Either the booking was deleted, or its status changed between the
    // read and the write - never silently overwrite the other change.
    const current = await BookingRepository.findBookingById(id);

    if (!current) {
      throw new AppError(404, "Booking not found");
    }

    throw new AppError(
      409,
      "This booking was updated by someone else. Please refresh and try again"
    );
  }

  return updatedBooking;
};

export const BookingService = {
  createBooking,
  getMyBookings,
  getManagerBookings,
  getAllBookings,
  getBookingById,
  updateBookingStatus,
};
