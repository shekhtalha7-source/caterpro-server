
import type { Request, Response } from "express";
import { BookingService } from "./booking.service.js";
import sendResponse from "../../utils/sendResponse.js";

// 1, Create Booking (only logged-in customers)
const createBooking = async (
  req: Request,
  res: Response
) => {
  const customerId = req.user.id;

  const booking = await BookingService.createBooking(
    customerId,
    req.body,
    req.user
  );

  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: "Booking created successfully",
    data: booking,
  });
};

// 2, Get My Bookings (customer's own bookings)
const getMyBookings = async (
  req: Request,
  res: Response
) => {
  const customerId = req.user.id;

  const bookings = await BookingService.getMyBookings(customerId);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Bookings retrieved successfully",
    data: bookings,
  });
};

// 3, Get Manager Bookings (bookings of the manager's own packages)
const getManagerBookings = async (
  req: Request,
  res: Response
) => {
  const managerId = req.user.id;

  const bookings = await BookingService.getManagerBookings(managerId);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Bookings retrieved successfully",
    data: bookings,
  });
};

// 4, Get All Bookings (admin)
const getAllBookings = async (
  req: Request,
  res: Response
) => {
  const bookings = await BookingService.getAllBookings();

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Bookings retrieved successfully",
    data: bookings,
  });
};

// 5, Get Booking By ID (ownership is checked in the service)
const getBookingById = async (
  req: Request<{ id: string }>,
  res: Response
) => {
  const { id } = req.params;

  const booking = await BookingService.getBookingById(id, req.user);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Booking retrieved successfully",
    data: booking,
  });
};

// 6, Update Booking Status (owning manager or admin)
const updateBookingStatus = async (
  req: Request<{ id: string }>,
  res: Response
) => {
  const { id } = req.params;
  const { status } = req.body;

  const booking = await BookingService.updateBookingStatus(
    id,
    req.user,
    status
  );

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Booking status updated successfully",
    data: booking,
  });
};
// 7. Cancel Own Pending Booking
const cancelBooking = async (
  req: Request<{ id: string }>,
  res: Response
) => {
  const { id } = req.params;

  const booking = await BookingService.cancelBooking(
    id,
    req.user
  );

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Booking cancelled successfully",
    data: booking,
  });
};

export const BookingController = {
  createBooking,
  getMyBookings,
  getManagerBookings,
  getAllBookings,
  getBookingById,
  updateBookingStatus,
  cancelBooking,
};
