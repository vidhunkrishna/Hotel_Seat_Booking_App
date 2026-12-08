import { reservationLocksModel } from "../models/reservationlock.model.js";

export const EnsureReservationLocks = async (hotel, tables, date, session) => {
  for (const table of tables) {
    try {
      await reservationLocksModel.updateOne(
        { hotel, table, date },
        {
          $setOnInsert: {
            hotel,
            table,
            date,
            reservations: [],
          },
        },
        { upsert: true, session },
      );
    } catch (error) {
      if (error.code !== 11000) {
        throw error;
      }
    }
  }
};

export const AcquireReservationLock = async (
  session,
  hotel,
  table,
  date,
  startTime,
  endTime,
  bookingId,
) => {
  const lock = await reservationLocksModel.findOneAndUpdate(
    {
      hotel,
      table,
      date,
      reservations: {
        $not: {
          $elemMatch: {
            status: { $ne: "Cancelled" },
            startTime: { $lt: endTime },
            endTime: { $gt: startTime },
          },
        },
      },
    },
    {
      $push: {
        reservations: {
          booking: bookingId,
          startTime,
          endTime,
          status: "Pending",
        },
      },
    },
    {
      returnDocument: "after",
      session,
    },
  );

  if (!lock) {
    const error = new Error(`Table ${table} is already reserved for this time`);
    error.statusCode = 409;
    throw error;
  }

  return lock;
};
export const SetReservationStatus = async (
  session,
  hotel,
  tables,
  date,
  bookingId,
  status,
) => {
  for (const table of tables) {
    const result = await reservationLocksModel.updateOne(
      {
        hotel,
        table,
        date,
        reservations: {
          $elemMatch: {
            booking: bookingId,
            status: { $ne: "Cancelled" },
          },
        },
      },
      {
        $set: {
          "reservations.$.status": status,
        },
      },
      { session },
    );
    if (result.modifiedCount !== 1) {
      throw new Error(`Failed to update reservation lock for table ${table}`);
    }
  }
};
