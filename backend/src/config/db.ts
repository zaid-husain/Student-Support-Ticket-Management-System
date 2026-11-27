// src/config/db.ts
import mongoose from "mongoose";
import { env } from "./env";
import pino from "pino";

const logger = pino({ level: env.LOG_LEVEL });

export const connectDB = async () => {
  try {
    await mongoose.connect(env.MONGO_URI, {
      // options are optional in recent mongoose
    });
    logger.info("MongoDB connected");
  } catch (err) {
    logger.error({ err }, "MongoDB connection error");
    process.exit(1);
  }
};
