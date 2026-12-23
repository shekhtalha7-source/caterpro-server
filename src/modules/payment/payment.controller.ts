
import type { Request, Response } from "express";
import { PaymentService } from "./payment.service.js";
import { handleStripeWebhook } from "./payment.webhook.js";
import sendResponse from "../../utils/sendResponse.js";

// 1, Initiate Payment (customer pays for own completed booking)
const initiatePayment = async (
  req: Request,
  res: Response
) => {
  const customerId = req.user.id;

  const result = await PaymentService.initiatePayment(
    customerId,
    req.body
  );

  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: "Payment session created. Redirect the customer to the gateway.",
    data: result,
  });
};

// 2, Verify Payment (backend asks the gateway, never the frontend)
const verifyPayment = async (
  req: Request,
  res: Response
) => {
  const payment = await PaymentService.verifyPayment(req.user, req.body);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Payment verified successfully",
    data: payment,
  });
};

// 3, Get My Payments (customer)
const getMyPayments = async (
  req: Request,
  res: Response
) => {
  const customerId = req.user.id;

  const payments = await PaymentService.getMyPayments(customerId);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Payments retrieved successfully",
    data: payments,
  });
};

// 4, Get Payment By Booking
const getPaymentByBooking = async (
  req: Request<{ bookingId: string }>,
  res: Response
) => {
  const { bookingId } = req.params;

  const payment = await PaymentService.getPaymentByBooking(
    bookingId,
    req.user
  );

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Payment retrieved successfully",
    data: payment,
  });
};

// 5, Get Payment By ID
const getPaymentById = async (
  req: Request<{ id: string }>,
  res: Response
) => {
  const { id } = req.params;

  const payment = await PaymentService.getPaymentById(id, req.user);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Payment retrieved successfully",
    data: payment,
  });
};

export const PaymentController = {
  initiatePayment,
  verifyPayment,
  getMyPayments,
  getPaymentByBooking,
  getPaymentById,
  handleStripeWebhook,
};
