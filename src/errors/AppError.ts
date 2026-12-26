
class AppError extends Error {
  public statusCode: number;
  public isOperational: boolean;

  constructor(
    statusCode: number,
    message: string,
    isOperational = true
  ) {
    super(message);

    this.name = "AppError";
    this.statusCode = statusCode;
    this.isOperational = isOperational;

    // Maintain correct prototype inheritance
    Object.setPrototypeOf(this, new.target.prototype);

    // Capture error stack trace
    Error.captureStackTrace(this, this.constructor);
  }
}

export default AppError;
