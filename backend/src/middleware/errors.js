export function requestError(message, statusCode = 400) {
  return Object.assign(new Error(message), { statusCode });
}

export function handleError(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error.code === 11000) {
    return res.status(409).json({ message: "A record with those details already exists" });
  }
  if (error.name === "CastError") return res.status(400).json({ message: "Invalid field value" });
  if (error.name === "ValidationError") {
    return res.status(400).json({ message: Object.values(error.errors)[0].message });
  }
  const status = error.statusCode || error.status || 500;
  res.status(status).json({ message: status >= 500 ? "Unable to complete the request" : error.message });
}
