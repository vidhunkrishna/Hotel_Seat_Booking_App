import Razorpay from "razorpay";

export const razorpay = process.env.RAZOR_KEY_ID && process.env.RAZOR_KEY_SECRET ? new Razorpay({
  key_id: process.env.RAZOR_KEY_ID,
  key_secret: process.env.RAZOR_KEY_SECRET,
}) : null;
