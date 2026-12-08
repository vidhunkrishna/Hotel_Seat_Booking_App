import "dotenv/config";
import mongoose from "mongoose";
import app from "./app.js";
import { connectDb } from "./config/db.js";
import { validateEnvironment } from "./config/environment.js";

try {
  validateEnvironment();
  await connectDb();
  const port = Number(process.env.PORT || 9090);
  const server = app.listen(port, () =>
    console.log(`API listening on port ${server.address().port}`),
  );
} catch {
  console.error(
    "API startup failed. Check environment settings, MongoDB connectivity, indexes and replica-set configuration.",
  );
  await mongoose.disconnect();
  process.exitCode = 1;
}
