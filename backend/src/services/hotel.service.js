import { hotelModel } from "../models/hotel.model.js";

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

  return await hotelModel.create({
    name,
    imageurl,
    description,
    address,
    contact,
    openingTime,
    closingTime,
    status,
    admin: adminId,
  });
};
export const GetHotels = async () => {
  return await hotelModel.find().populate({
    path: "admin",
    select: "name email role -_id ",
  });
};
export const GetHotelById = async (id) => {
  return await hotelModel
    .findOne({
      _id: id,
    })
    .populate({
      path: "admin",
      select: "name email role -_id",
    });
};
export const PatchHotelById = async (userId, userRole, id, data) => {
  const hotel = await hotelModel.findById(id);

  if (!hotel) {
    throw new Error("Hotel not found");
  }

  if (userRole !== "super_admin" && hotel.admin.toString() !== userId) {
    throw new Error("You are not allowed to modify this hotel");
  }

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

  return await hotelModel.findByIdAndUpdate(id, updateData, {
    new: true,
    runValidators: true,
  });
};
export const DeleteHotel = async (userId, userRole, id) => {
  const hotel = await hotelModel.findById(id);

  if (!hotel) {
    throw new Error("Hotel not found");
  }

  if (userRole !== "super_admin" && hotel.admin.toString() !== userId) {
    throw new Error("You are not allowed to delete this hotel");
  }

  return await hotelModel.deleteOne({ _id: id });
};

export const GetManagedHotel = async (userId, userRole) => {
  if (userRole === "super_admin") {
    return hotelModel.find();
  } else if (userRole === "hotel_admin") {
    return hotelModel.find({ admin: userId });
  } else {
    throw new Error("Access Denied");
  }
};
