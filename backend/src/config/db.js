import mongoose from "mongoose";

export const connectDb = async () => {
  await mongoose.connect(process.env.MONGO_URL, { serverSelectionTimeoutMS: 10000 });
  const topology = await mongoose.connection.db.admin().command({ hello: 1 });
  if (!topology.setName && topology.msg !== "isdbgrid") throw new Error("Transactions require a replica set");
  await Promise.all(Object.values(mongoose.models).map(model => model.init()));
};
