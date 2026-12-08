import { hotelModel } from "../models/hotel.model.js";

import { userModel } from "../models/user.models.js";
import { tableModel } from "../models/table.model.js";
import { bookingsModel } from "../models/bookings.model.js";
import { reviewModel } from "../models/reviews.model.js";
import { reservationLocksModel } from "../models/reservationlock.model.js";
import { requestError } from "../middleware/errors.js";
import { hotelTime } from "./bookingtime.js";
import mongoose from "mongoose";

export async function managedHotel(userId, role, id, session) {
  const hotel = session
    ? await hotelModel.findByIdAndUpdate(id, { $inc: { __v: 1 } }, { returnDocument: "after", session })
    : await hotelModel.findById(id);
  if (!hotel) throw requestError("Hotel not found", 404);
  if (role !== "super_admin" && String(hotel.admin) !== userId) {
    throw requestError("You do not manage this hotel", 403);
  }
  return hotel;
}

export const AddHotel = async (adminId, data) => {
  const {
    name,
    imageurl,
    description,
    address,
    contact,
    openingTime,
    closingTime,
    status,
  } = data;

  return mongoose.connection.transaction(async session => {
    const owner = await userModel.findOneAndUpdate({ _id: adminId, removedAt: null, role: { $in: ["hotel_admin", "super_admin"] } }, { $inc: { __v: 1 } }, { session });
    if (!owner) throw requestError("Administrator access required", 403);
    const hotel = new hotelModel({
      name,
      imageurl,
      description,
      address,
      contact,
      openingTime: hotelTime(openingTime),
      closingTime: hotelTime(closingTime),
      status,
      admin: adminId,
    });
    return hotel.save({ session });
  });
};
export const GetHotels = async () => {
  return await hotelModel.find({ status: { $ne: "inActive" } }).populate({
    path: "admin",
    select: "name -_id ",
  });
};
export const GetHotelById = async (id) => {
  return await hotelModel
    .findOne({
      _id: id,
      status: { $ne: "inActive" },
    })
    .populate({
      path: "admin",
      select: "name -_id",
    });
};
export const PatchHotelById = async (userId, userRole, id, data) => {
  const allowedFields = [
    "name",
    "imageurl",
    "description",
    "address",
    "contact",
    "openingTime",
    "closingTime",
    "status",
  ];

  const updateData = {};

  for (const field of allowedFields) {
    if (data[field] !== undefined) {
      updateData[field] = data[field];
    }
  }

  return mongoose.connection.transaction(async (session) => {
    const hotel = await managedHotel(userId, userRole, id, session);
    if (updateData.openingTime !== undefined) updateData.openingTime = hotelTime(updateData.openingTime);
    if (updateData.closingTime !== undefined) updateData.closingTime = hotelTime(updateData.closingTime);
    hotel.set(updateData);
    return hotel.save({ session });
  });
};

export const DeleteHotel = async (userId, userRole, id) => {
  return mongoose.connection.transaction(async (session) => {
    const hotel = await managedHotel(userId, userRole, id, session);
    for (const model of [tableModel, bookingsModel, reviewModel, reservationLocksModel]) {
      if (await model.exists({ hotel: id }).session(session)) {
        throw requestError("This hotel has related records. Deactivate it to keep its history.", 409);
      }
    }
    await hotel.deleteOne({ session });
    return { message: "Hotel deleted" };
  });
};

export async function AssignHotel(actorId, hotelId, managerId) {
  if (!mongoose.isObjectIdOrHexString(managerId)) throw requestError("Select a valid hotel administrator");
  return mongoose.connection.transaction(async session => {
    const actor = await userModel.findOneAndUpdate({ _id: actorId, role: "super_admin", removedAt: null },
      { $inc: { __v: 1 } }, { session });
    if (!actor) throw requestError("Super administrator access required", 403);
    const manager = await userModel.findOneAndUpdate({ _id: managerId, role: "hotel_admin", removedAt: null },
      { $inc: { __v: 1 } }, { session });
    if (!manager) throw requestError("Select a hotel administrator");
    const hotel = await managedHotel(actorId, "super_admin", hotelId, session);
    hotel.admin = manager._id;
    return hotel.save({ session });
  });
}

export const GetManagedHotel = async (userId, userRole) => {
  if (userRole === "super_admin") {
    return hotelModel.find();
  } else if (userRole === "hotel_admin") {
    return hotelModel.find({ admin: userId });
  } else {
    throw new Error("Access Denied");
  }
};
