import api from "./api.js";
export const hotelBookings = async id => (await api.get(`/hotels/${id}/bookings`)).data;
export const updateBookingStatus = async (id, status) => (await api.patch(`/bookings/${id}/status`, { status })).data;
export const createBooking = async (bookingData) => {
  const response = await api.post("/bookings", bookingData);
  return response.data;
};
export const getMyBookings = async () => {
  const response = await api.get("/bookings/my");
  return response.data;
};
export const cancelBooking = async (bookingId) => {
  const response = await api.patch(`/bookings/${bookingId}/cancel`);
  return response.data;
};
