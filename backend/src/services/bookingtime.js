import { requestError } from "../middleware/errors.js";

const clock = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export function hotelTime(value) {
  if (clock.test(value)) return value;
  const match = /^(\d{1,2}):([0-5]\d)\s*(AM|PM)?$/i.exec(value);
  if (match) {
    let hour = Number(match[1]);
    if (match[3] && hour >= 1 && hour <= 12) hour = hour % 12 + (match[3].toUpperCase() === "PM" ? 12 : 0);
    else if (match[3] || hour > 23) throw requestError("Invalid hotel hours");
    return String(hour).padStart(2, "0") + ":" + match[2];
  }
  throw requestError("Invalid hotel hours");
}

export function validateSlot(hotel, date, start, end) {
  const day = new Date(date + "T00:00:00Z");
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== date) {
    throw requestError("Enter a valid reservation date");
  }
  if (typeof start !== "string" || typeof end !== "string" || !clock.test(start) || !clock.test(end) || start >= end) {
    throw requestError("Select a start and end time on the same day");
  }
  if (Date.parse(`${date}T${start}:00+05:30`) <= Date.now()) throw requestError("Select a future reservation time");
  const open = hotelTime(hotel.openingTime);
  const close = hotelTime(hotel.closingTime);
  const outside = open < close ? start < open || end > close : open > close && start < open && end > close;
  if (outside) throw requestError("Reservation must be within the hotel's opening hours");
}
