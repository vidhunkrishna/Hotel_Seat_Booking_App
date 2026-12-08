import express from "express";
import cors from "cors";
import { router } from "./routes/auth.route.js";
import { hotelRouter } from "./routes/hotel.route.js";
import { tableRouter } from "./routes/table.route.js";
import { bookingRouter } from "./routes/bookings.route.js";
import { reviewRouter } from "./routes/reviews.route.js";
import { notificationRouter } from "./routes/notifications.route.js";
import { paymentsRouter } from "./routes/payments.route.js";
import { qrRouter } from "./routes/qr.route.js";
import { analyticsRouter } from "./routes/analytics.route.js";
import morgon from "morgan";
import cookieParser from "cookie-parser";
import { handleError } from "./middleware/errors.js";
import { frontendOrigin } from "./config/environment.js";
const app = express();

app.disable("x-powered-by");
if (process.env.TRUST_PROXY_HOPS) app.set("trust proxy", Number(process.env.TRUST_PROXY_HOPS));
app.use(
  cors({
    origin: frontendOrigin,
    credentials: true,
  }),
);
app.use("/api/auth", (req, res, next) => {
  if (req.method === "POST" && (req.get("X-Requested-With") !== "XMLHttpRequest" ||
      (req.get("Origin") && req.get("Origin") !== frontendOrigin))) {
    return res.status(403).json({ message: "Untrusted session request" });
  }
  res.set("Cache-Control", "no-store");
  next();
});
app.use(express.json({ limit: "64kb" }));
app.use(cookieParser());
if (process.env.NODE_ENV !== "test") app.use(morgon(":method :status :response-time ms"));
app.use("/api", router);
app.use("/api/hotels", hotelRouter);
app.use("/api", tableRouter);
app.use("/api", bookingRouter);
app.use("/api", reviewRouter);
app.use("/api", notificationRouter);
app.use("/api", paymentsRouter);
app.use("/api", qrRouter);
app.use("/api", analyticsRouter);
app.use(handleError);
export default app;
