import express from "express";
import crypto from "crypto";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import { apiLimiter } from "./middleware/rateLimit";
import { errorHandler } from "./middleware/errorHandler";
import { verifyOrigin, requireJsonContentType } from "./middleware/auth";
import { env } from "./config/env";

import authRoutes from "./routes/auth";
import ticketRoutes from "./routes/tickets";
import staffRoutes from "./routes/staff";
import reopenRequestRoutes from "./routes/reopenRequests";
import healthRoutes from "./routes/health";

const app = express();

// Request ID assignment
app.use((req, res, next) => {
  const reqId = (req.headers["x-request-id"] as string) || crypto.randomUUID();
  req.headers["x-request-id"] = reqId;
  res.setHeader("X-Request-Id", reqId);
  next();
});

// Structured logging with redaction of secrets/cookies/passwords
if (env.NODE_ENV !== "test") {
  app.use(
    pinoHttp({
      level: env.LOG_LEVEL,
      redact: {
        paths: [
          "req.headers.cookie",
          "req.headers['x-csrf-token']",
          "req.headers.authorization",
          "res.headers['set-cookie']",
          "req.body.password",
        ],
        remove: true,
      },
    })
  );
}

// Security headers
app.use(helmet());

if (env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

// Strict CORS allowlist
app.use(
  cors({
    origin: env.APP_ORIGIN,
    credentials: true,
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "X-CSRF-Token", "X-Request-Id"],
  })
);

// Body and cookie parsing
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false, limit: "1mb" }));
app.use(cookieParser());

// Rate limit, Origin check, Content-Type check, no-store caching
app.use("/api", apiLimiter);
app.use("/api", verifyOrigin);
app.use("/api", requireJsonContentType);
app.use("/api", (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  res.set("Pragma", "no-cache");
  next();
});

// Routes
app.use("/", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/tickets", ticketRoutes);
app.use("/api/staff", staffRoutes);
app.use("/api/reopen-requests", reopenRequestRoutes);

// 404 handler for API routes
app.use("/api/*", (_req, res) => {
  res.status(404).json({
    success: false,
    code: "NOT_FOUND",
    message: "API endpoint not found",
  });
});

// Centralized error handler
app.use(errorHandler);

export default app;
