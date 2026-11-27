import app from "./app";
import { connectDB } from "./config/db";
import { env } from "./config/env";
import pino from "pino";

const logger = pino({ level: env.LOG_LEVEL });

async function start() {
  await connectDB();

  const server = app.listen(env.PORT, () => {
    logger.info(
      `Student Support & Ticket Management System API running on port ${env.PORT} [${env.NODE_ENV}]`
    );
  });

  server.requestTimeout = 30000;

  const shutdown = (signal: string) => {
    logger.info(`${signal} received. Shutting down gracefully...`);
    server.close(() => {
      logger.info("Server closed");
      process.exit(0);
    });

    setTimeout(() => {
      logger.error("Forced shutdown");
      process.exit(1);
    }, 10000);
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

start().catch((err) => {
  logger.error({ err }, "Failed to start server");
  process.exit(1);
});
