import { ZodError } from "zod";
import multer from "multer";
import { env } from "../config/env.js";
import { ApiError } from "../utils/apiResponse.js";

export const notFoundHandler = (req, _res, next) => {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`, "NOT_FOUND"));
};

export const errorHandler = (err, _req, res, _next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || "Internal server error";
  let code = err.code || "INTERNAL_ERROR";
  let errors = err.errors || null;

  if (err instanceof ZodError) {
    statusCode = 400;
    code = "VALIDATION_ERROR";
    errors = err.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    }));
    message = errors[0]?.message || "Validation failed";
  } else if (err instanceof multer.MulterError) {
    statusCode = 400;
    code = "UPLOAD_ERROR";
    message =
      err.code === "LIMIT_FILE_SIZE"
        ? "Image file must be 2 MB or smaller."
        : err.message;
  } else if (err.name === "ValidationError") {
    statusCode = 400;
    code = "VALIDATION_ERROR";
    errors = Object.values(err.errors || {}).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    message = errors[0]?.message || "Validation failed";
  } else if (err.name === "CastError") {
    statusCode = 400;
    code = "INVALID_ID";
    message = "Invalid resource identifier.";
  } else if (err.code === 11000) {
    statusCode = 409;
    code = "DUPLICATE_ENTRY";
    const field = Object.keys(err.keyPattern || {})[0] || "field";
    message = `An account with this ${field} already exists.`;
  }

  if (statusCode >= 500 && env.NODE_ENV !== "test") {
    console.error(`[Error ${statusCode}] ${code}: ${err.message}`);
  }

  res.status(statusCode).json({
    success: false,
    message,
    code,
    ...(errors ? { errors } : {}),
    ...(env.NODE_ENV === "development" && statusCode >= 500 ? { stack: err.stack } : {}),
  });
};
