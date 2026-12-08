import QRCode from "qrcode";
import crypto from "crypto";
import mongoose from "mongoose";
import { bookingsModel } from "../models/bookings.model.js";
import { qrModel } from "../models/qr.model.js";
import { managedHotel } from "./hotel.service.js";
import { paymentsModel } from "../models/payments.model.js";
import { requestError } from "../middleware/errors.js";

const hashToken = token => crypto.createHash("sha256").update(token).digest("hex");

export const GenerateQR = async (userId, bookingId) => {
  const token = crypto.randomBytes(32).toString("hex");
  await mongoose.connection.transaction(async session => {
    const booking = await bookingsModel.findOneAndUpdate(
      { _id: bookingId, user: userId, status: "Confirmed", qrVerified: { $ne: true } },
      { $inc: { __v: 1 } }, { session });
    if (!booking) throw requestError("A confirmed reservation awaiting check-in is required");
    const expiresAt = new Date(`${booking.date}T${booking.endTime}:00+05:30`);
    if (expiresAt <= new Date()) throw requestError("This reservation has ended");
    if (!await paymentsModel.exists({ booking: bookingId, status: "Success" }).session(session)) {
      throw requestError("Verified payment is required for check-in");
    }
    await qrModel.updateOne({ booking: bookingId, verified: false },
      { $set: { tokenHash: hashToken(token), expiresAt } }, { upsert: true, session });
  });
  return { bookingId, qrCode: await QRCode.toDataURL(token) };
};

export const VerifyQR = async (userId, role, token) => {
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) throw requestError("Invalid QR token");
  return mongoose.connection.transaction(async session => {
    const qr = await qrModel.findOne({ tokenHash: hashToken(token), verified: false, expiresAt: { $gt: new Date() } }).session(session);
    if (!qr) throw requestError("Invalid, expired or already used QR");
    const booking = await bookingsModel.findOne({ _id: qr.booking, status: "Confirmed", qrVerified: { $ne: true } }).session(session);
    if (!booking) throw requestError("This reservation cannot be checked in");
    await managedHotel(userId, role, booking.hotel, session);
    if (!await paymentsModel.exists({ booking: booking._id, status: "Success" }).session(session)) {
      throw requestError("Verified payment is required for check-in");
    }
    qr.set({ verified: true, verifiedBy: userId, verifiedAt: new Date() });
    booking.qrVerified = true;
    await qr.save({ session });
    await booking.save({ session });
    return { message: "QR verified successfully", booking };
  });
};
