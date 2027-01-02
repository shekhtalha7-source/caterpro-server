
import type { Request, Response } from "express";
import { ReviewService } from "./review.service.js";
import sendResponse from "../../utils/sendResponse.js";

// 1, Create Review (only the booking's customer)
const createReview = async (
  req: Request,
  res: Response
) => {
  const customerId = req.user.id;

  const review = await ReviewService.createReview(
    customerId,
    req.body,
    req.user
  );

  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: "Review created successfully",
    data: review,
  });
};

// 2, Get My Reviews (customer)
const getMyReviews = async (
  req: Request,
  res: Response
) => {
  const customerId = req.user.id;

  const reviews = await ReviewService.getMyReviews(customerId);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Reviews retrieved successfully",
    data: reviews,
  });
};

// 3.1 Get Latest Reviews (public homepage)
const getLatestReviews = async (_req: Request, res: Response) => {
  const reviews = await ReviewService.getLatestReviews();

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Latest reviews retrieved successfully",
    data: reviews,
  });
};

// 3, Get Package Reviews by slug (public)
const getPackageReviews = async (
  req: Request<{ slug: string }>,
  res: Response
) => {
  const { slug } = req.params;

  const reviews = await ReviewService.getPackageReviews(slug);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Reviews retrieved successfully",
    data: reviews,
  });
};

// 4, Get Manager Reviews (reviews of own packages)
const getManagerReviews = async (
  req: Request,
  res: Response
) => {
  const managerId = req.user.id;

  const reviews = await ReviewService.getManagerReviews(managerId);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Reviews retrieved successfully",
    data: reviews,
  });
};

// 5, Get Review By ID (ownership checked in the service)
const getReviewById = async (
  req: Request<{ id: string }>,
  res: Response
) => {
  const { id } = req.params;

  const review = await ReviewService.getReviewById(id, req.user);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Review retrieved successfully",
    data: review,
  });
};

// 6, Update Review (owner or admin)
const updateReview = async (
  req: Request<{ id: string }>,
  res: Response
) => {
  const { id } = req.params;

  const review = await ReviewService.updateReview(id, req.user, req.body);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Review updated successfully",
    data: review,
  });
};

// 7, Delete Review (owner or admin)
const deleteReview = async (
  req: Request<{ id: string }>,
  res: Response
) => {
  const { id } = req.params;

  const result = await ReviewService.deleteReview(id, req.user);

  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Review deleted successfully",
    data: result,
  });
};

export const ReviewController = {
  createReview,
  getMyReviews,
  getPackageReviews,
  getManagerReviews,
  getReviewById,
  updateReview,
  deleteReview,
  getLatestReviews,
};
