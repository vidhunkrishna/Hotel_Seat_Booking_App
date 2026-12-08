import mongoose from "mongoose";
const users = mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      unique: true,
      lowercase: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Enter a valid email address"],
    },
    password: {
      type: String,
      required: true,
    },
    removedAt: { type: Date, default: null },
    tokenVersion: { type: Number, default: 0 },
    role: {
      type: String,
      enum: ["user", "hotel_admin", "super_admin"],
      default: "user",
    },
  },
  {
    timestamps: true,
  },
);
export default users;
