import mongoose from "mongoose";
import { tableModel } from "../models/table.model.js";
import { hotelModel } from "../models/hotel.model.js";
import { bookingsModel } from "../models/bookings.model.js";
import { reservationLocksModel } from "../models/reservationlock.model.js";
import { managedHotel } from "./hotel.service.js";
import { requestError } from "../middleware/errors.js";

function tableFields(data) {
  const { tableNumber, capacity, location, price, status } = data;
  return Object.fromEntries(Object.entries({ tableNumber, capacity, location, price, status })
    .filter(([, value]) => value !== undefined));
}

async function checkNumber(hotel, tableNumber, id, session) {
  if (tableNumber === undefined) return;
  const filter = { hotel, tableNumber };
  if (id) filter._id = { $ne: id };
  if (await tableModel.exists(filter).session(session)) {
    throw requestError("This table number already exists in the hotel", 409);
  }
}

export const AddTable = async (userId, role, hotelId, data) => {
  return mongoose.connection.transaction(async session => {
    await managedHotel(userId, role, hotelId, session);
    await checkNumber(hotelId, data.tableNumber, null, session);
    const table = new tableModel({ ...tableFields(data), hotel: hotelId });
    return table.save({ session });
  });
};

export const GetTables = async (hotelId) => {
  if (!await hotelModel.exists({ _id: hotelId, status: { $ne: "inActive" } })) {
    throw requestError("Hotel is unavailable", 404);
  }
  return tableModel.find({ hotel: hotelId }).sort({ tableNumber: 1 });
};

export const GetTableById = async (id) => {
  const table = await tableModel.findById(id);
  if (!table || !await hotelModel.exists({ _id: table.hotel, status: { $ne: "inActive" } })) {
    throw requestError("Table not found", 404);
  }
  return table;
};

export async function GetManagedTables(userId, role, hotelId) {
  await managedHotel(userId, role, hotelId);
  return tableModel.find({ hotel: hotelId }).sort({ tableNumber: 1 });
}

async function managedTable(userId, role, id, session) {
  const table = await tableModel.findById(id).session(session);
  if (!table) throw requestError("Table not found", 404);
  await managedHotel(userId, role, table.hotel, session);
  return table;
}

export const PatchTable = async (userId, role, id, data) => {
  return mongoose.connection.transaction(async session => {
    const table = await managedTable(userId, role, id, session);
    if (data.tableNumber !== undefined && Number(data.tableNumber) !== table.tableNumber) {
      await checkNumber(table.hotel, data.tableNumber, id, session);
    }
    table.set(tableFields(data));
    return table.save({ session });
  });
};

export const DeleteTable = async (userId, role, id) => {
  return mongoose.connection.transaction(async session => {
    const table = await managedTable(userId, role, id, session);
    if (await bookingsModel.exists({ tables: id }).session(session) ||
        await reservationLocksModel.exists({ table: id }).session(session)) {
      throw requestError("This table has reservation history. Deactivate it instead.", 409);
    }
    await table.deleteOne({ session });
    return { message: "Table deleted" };
  });
};
