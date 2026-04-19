import mongoose from "mongoose";
import { env } from "./config/env";
import { logger } from "./config/logger";

mongoose.set("strictQuery", true);

export async function connectDb(uri: string = env.MONGODB_URI): Promise<void> {
  if (!uri) throw new Error("MONGODB_URI is not set");
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10_000,
  });
  logger.info({ host: mongoose.connection.host, db: mongoose.connection.name }, "mongo connected");
}

export async function disconnectDb(): Promise<void> {
  await mongoose.disconnect();
}
