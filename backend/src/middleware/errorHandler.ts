import { Request, Response, NextFunction } from "express";
import { ValidationError, AppError } from "../utils/errors";
import { env } from "../config/env";
import pino from "pino";

const logger = pino({ level: env.LOG_LEVEL });

export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof ValidationError) {
    res.status(err.statusCode).json({
      success: false,
      code: err.code,
      message: err.message,
      errors: err.errors,
    });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      code: err.code,
      message: err.message,
    });
    return;
  }

  // Invalid JSON body syntax error
  if (err instanceof SyntaxError && "status" in err && (err as { status?: number }).status === 400) {
    res.status(400).json({
      success: false,
      code: "INVALID_JSON",
      message: "Malformed JSON request body",
    });
    return;
  }

  // Mongoose duplicate key error
  if ((err as unknown as Record<string, unknown>).code === 11000) {
    res.status(409).json({
      success: false,
      code: "DUPLICATE_ENTRY",
      message: "A record with this information already exists",
    });
    return;
  }

  // Mongoose CastError (bad ObjectId)
  if (err.name === "CastError") {
    res.status(400).json({
      success: false,
      code: "INVALID_ID",
      message: "Invalid resource identifier",
    });
    return;
  }

  // Mongoose VersionError (optimistic concurrency)
  if (err.name === "VersionError") {
    res.status(409).json({
      success: false,
      code: "VERSION_CONFLICT",
      message:
        "This record was modified by another operation. Please refresh and try again.",
    });
    return;
  }

  logger.error(
    {
      requestId: req.headers["x-request-id"],
      errorName: err.name,
      errorMessage: err.message,
    },
    "Unexpected error"
  );

  res.status(500).json({
    success: false,
    code: "INTERNAL_ERROR",
    message:
      env.NODE_ENV === "production"
        ? "An unexpected error occurred"
        : err.message,
  });
}
