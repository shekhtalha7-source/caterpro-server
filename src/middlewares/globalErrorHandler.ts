
import type { ErrorRequestHandler } from "express";

import AppError from "../errors/AppError.js";
import { env } from "../config/env.js";

export const globalErrorHandler: ErrorRequestHandler = (
  err,
  req,
  res,
  _next
) => {
  let statusCode = 500;
  let message = "Internal Server Error";

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
  } else if (err instanceof Error) {
    if (env.NODE_ENV === "development") {
      message = err.message;
    }

    console.error("Unexpected Error:", err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(env.NODE_ENV === "development" && err instanceof Error
      ? { stack: err.stack }
      : {}),
  });
};
