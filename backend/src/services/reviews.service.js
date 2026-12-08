import mongoose from "mongoose";
import { reviewModel } from "../models/reviews.model.js";
import { bookingsModel } from "../models/bookings.model.js";
import { hotelModel } from "../models/hotel.model.js";
import { requestError } from "../middleware/errors.js";

async function updateRating(hotel, session) {
  const [result] = await reviewModel.aggregate([
    { $match: { hotel } }, { $group: { _id: null, average: { $avg: "$rating" } } },
  ]).session(session);
  await hotelModel.updateOne({ _id: hotel }, { rating: Number((result?.average || 0).toFixed(2)), $inc: { __v: 1 } }, { session });
}

export const Addreview = async (userId, hotelId, data) => {
  return mongoose.connection.transaction(async session => {
    if (!await bookingsModel.exists({ hotel: hotelId, user: userId, status: "Completed" }).session(session)) {
      throw requestError("Complete a visit before reviewing this hotel", 403);
    }
    const review = new reviewModel({ user: userId, hotel: hotelId, rating: data.rating, comment: data.comment });
    await review.save({ session });
    await updateRating(review.hotel, session);
    return review;
  });
};

export const Getreviews = hotelId => reviewModel.find({ hotel: hotelId });

async function changeReview(userId, id, data) {
  return mongoose.connection.transaction(async session => {
    const review = await reviewModel.findById(id).session(session);
    if (!review) throw requestError("Review not found", 404);
    if (String(review.user) !== userId) throw requestError("You can only change your own review", 403);
    if (data) {
      if (data.rating !== undefined) review.rating = data.rating;
      if (data.comment !== undefined) review.comment = data.comment;
      await review.save({ session });
    } else {
      await review.deleteOne({ session });
    }
    await updateRating(review.hotel, session);
    return review;
  });
}
export const Editreview = (userId, id, data) => changeReview(userId, id, data);
export const Deletereview = (userId, id) => changeReview(userId, id, null);
