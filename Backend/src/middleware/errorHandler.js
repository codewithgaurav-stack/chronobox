export function errorHandler(err, req, res, next) {
  console.error("Unhandled Error:", err);

  if (res.headersSent) {
    return next(err);
  }

  const statusCode =
    err.statusCode || (err.name === "CastError" ? 400 : 500);

  const message =
    err.name === "CastError"
      ? "Invalid identifier format"
      : err.message || "Internal Server Error";

  res.status(statusCode).json({
    success: false,
    message,
  });
}