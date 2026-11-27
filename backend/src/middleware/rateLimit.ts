import rateLimit from "express-rate-limit";
import { env } from "../config/env";

const isTest = () => env.NODE_ENV === "test";

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  skipSuccessfulRequests: true,
  skip: isTest,
  message: {
    success: false,
    code: "RATE_LIMIT",
    message: "Too many failed login attempts. Please try again later.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

export const apiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 200,
  skip: isTest,
  message: {
    success: false,
    code: "RATE_LIMIT",
    message: "Too many requests. Please slow down.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

export const ticketCreateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 20,
  skip: isTest,
  message: {
    success: false,
    code: "RATE_LIMIT",
    message: "Too many tickets created. Please try again later.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

export const messageLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 30,
  skip: isTest,
  message: {
    success: false,
    code: "RATE_LIMIT",
    message: "Too many messages sent. Please slow down.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

export const signupLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10,
  skip: isTest,
  message: {
    success: false,
    code: "RATE_LIMIT",
    message: "Too many signup attempts. Please try again later.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});
