import { paymentsModel } from "../models/payments.model.js";
import { bookingsModel } from "../models/bookings.model.js";
import { notificationsModel } from "../models/notifications.model.js";
import { razorpay } from "../config/Razorpay.js";
import { SetReservationStatus } from "./reservationlock.service.js";
import { requestError } from "../middleware/errors.js";
import mongoose from "mongoose";
import crypto from "crypto";
export const Createpayment = async (userId, bookingId) => {
  if (!mongoose.isObjectIdOrHexString(bookingId)) throw requestError("Invalid booking ID");
  if (!razorpay) throw requestError("Payments are unavailable until the operator configures checkout", 503);
  const booking = await bookingsModel.findOne({
    _id: bookingId,
    user: userId,
  });

  if (!booking) {
    throw new Error("Booking not found");
  }

  if (booking.status !== "Pending") {
    throw new Error("Payment is not allowed for this booking");
  }

  const existingPayment = await paymentsModel.findOne({
    booking: bookingId,
    status: "Success",
  });

  if (existingPayment) {
    throw new Error("Booking is already paid");
  }

  const pendingPayment = await paymentsModel.findOne({
    booking: bookingId,
    status: "Pending",
    razorpayOrderId: { $exists: true, $ne: null },
  });

  if (pendingPayment) {
    return {
      payment: pendingPayment,
      keyId: process.env.RAZOR_KEY_ID,
    };
  }

  if (!Number.isFinite(booking.amount) || booking.amount < 1) {
    throw new Error("Invalid booking amount");
  }

  const checkoutUntil = new Date(Date.now() + 60000);
  const claimed = await bookingsModel.updateOne({
    _id: bookingId, status: "Pending",
    $or: [{ checkoutUntil: null }, { checkoutUntil: { $lte: new Date() } }],
  }, { $set: { checkoutUntil } });
  if (!claimed.modifiedCount) throw requestError("Checkout is being prepared. Try again shortly.", 409);

  try {
    const saved = await paymentsModel.findOne({ booking: bookingId, status: "Pending", razorpayOrderId: { $type: "string" } });
    if (saved) return { payment: saved, keyId: process.env.RAZOR_KEY_ID };
    const order = await razorpay.orders.create({
      amount: Math.round(booking.amount * 100),
      currency: "INR",
      receipt: `booking_${booking._id}`,
      notes: {
        bookingId: booking._id.toString(),
        userId: userId.toString(),
      },
    });

    return await mongoose.connection.transaction(async session => {
      const ready = await bookingsModel.updateOne({ _id: bookingId, status: "Pending", checkoutUntil },
        { $unset: { checkoutUntil: 1 } }, { session });
      if (!ready.modifiedCount) throw requestError("Reservation changed during checkout", 409);
      const payment = new paymentsModel({
        user: userId,
        booking: bookingId,
        amount: booking.amount,
        currency: "INR",
        razorpayOrderId: order.id,
        status: "Pending",
      });

      await payment.save({ session });
      return { payment, keyId: process.env.RAZOR_KEY_ID };
    });
  } finally {
    await bookingsModel.updateOne({ _id: bookingId, checkoutUntil }, { $unset: { checkoutUntil: 1 } });
  }
};

export const Verifypayment = async (userId, orderId, paymentId, signature) => {
  if (!razorpay) throw requestError("Payment verification is unavailable", 503);
  if (typeof orderId !== "string" || typeof paymentId !== "string" ||
      typeof signature !== "string" || !/^[a-f0-9]{64}$/i.test(signature)) throw requestError("Invalid payment details");
  const session = await mongoose.startSession();

  try {
    let verifiedPayment;

    await session.withTransaction(async () => {
      const payment = await paymentsModel
        .findOne({
          user: userId,
          razorpayOrderId: orderId,
        })
        .session(session);

      if (!payment) {
        throw new Error("Payment not found");
      }


      if (payment.status === "Failed") {
        throw new Error("Payment has already failed");
      }

      const body = `${payment.razorpayOrderId}|${paymentId}`;

      const expectedSignature = crypto
        .createHmac("sha256", process.env.RAZOR_KEY_SECRET)
        .update(body)
        .digest("hex");

      const signatureBuffer = Buffer.from(signature, "hex");
      const expectedBuffer = Buffer.from(expectedSignature, "hex");

      if (
        signatureBuffer.length !== expectedBuffer.length ||
        !crypto.timingSafeEqual(signatureBuffer, expectedBuffer)
      ) {
        throw new Error("Invalid payment signature");
      }

      if (payment.status === "Success") {
        if (payment.paymentId !== paymentId) throw new Error("Payment details do not match");
        verifiedPayment = payment;
        return;
      }

      const booking = await bookingsModel
        .findOne({
          _id: payment.booking,
          user: userId,
          status: "Pending",
        })
        .session(session);

      if (!booking) {
        throw new Error("Booking not found or cannot be confirmed");
      }

      const captured = await razorpay.payments.fetch(paymentId);
      if (captured.status !== "captured" || captured.order_id !== payment.razorpayOrderId ||
          Number(captured.amount) !== Math.round(booking.amount * 100) || captured.currency !== payment.currency) {
        throw requestError("Payment capture has not been verified. Retry verification shortly.", 409);
      }
      payment.paymentId = paymentId;
      payment.status = "Success";

      await payment.save({ session });

      booking.status = "Confirmed";
      await booking.save({ session });
      await SetReservationStatus(session, booking.hotel, booking.tables, booking.date, booking._id, "Confirmed");

      await notificationsModel.create(
        [
          {
            user: userId,
            message:
              "Your payment was successful and your booking has been confirmed.",
            type: "Payment",
            read: false,
          },
        ],
        { session },
      );

      verifiedPayment = payment;
    });

    return verifiedPayment;
  } finally {
    await session.endSession();
  }
};
