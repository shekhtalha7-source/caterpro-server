
import type { ErrorRequestHandler } from "express";

import AppError from "../errors/AppError.js";
import { env } from "../config/env.js";

export const globalErrorHandler: ErrorRequestHandler = (
  err,
  _req,
  res,
  _next
) => {
  let statusCode = 500;
  let message = "Internal Server Error";

  // 1. Our custom application errors
  if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
  }

  // 2. Invalid JSON request body
  else if (err?.type === "entity.parse.failed") {
    statusCode = 400;
    message = "Invalid JSON request body";
  }

  // 3. Request body exceeds configured size limit
  else if (err?.type === "entity.too.large") {
    statusCode = 413;
    message = "Request body is too large";
  }

  // 4. MongoDB duplicate key error
  else if (err?.code === 11000) {
    statusCode = 409;
    message = "A record with this information already exists";
  }

  // 5. Unexpected errors
  else if (err instanceof Error) {
    if (env.NODE_ENV === "development") {
      message = err.message;
    }

    console.error("Unexpected Error:", err);
  } else {
    console.error("Unknown Error:", err);
  }

  // 6. Send error response
  res.status(statusCode).json({
    success: false,
    message,
    ...(env.NODE_ENV === "development" && err instanceof Error
      ? { stack: err.stack }
      : {}),
  });
};
