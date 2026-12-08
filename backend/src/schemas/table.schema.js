import mongoose from "mongoose";

export const tableSchema = mongoose.Schema(
  {
    hotel: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Hotel",
      required: true,
    },
    tableNumber: {
      type: Number,
      min: 1,
      validate: Number.isSafeInteger,
      required: true,
    },
    capacity: {
      type: Number,
      validate: Number.isSafeInteger,
      required: true,
      min: [1, "Capacity should be atleast 1"],
    },
    location: {
      type: String,
      trim: true,
      required: true,
    },
    status: {
      type: String,
      enum: ["Active", "InActive"],
      default: "Active",
    },
    price: {
      type: Number,
      required: true,
      min: [0, "Price cannot be negative"],
    },
  },
  {
    timestamps: true,
  },
);
