import crypto from "crypto";
import { Request, Response, NextFunction } from "express";
import { Session } from "../models/Session";
import { User } from "../models/User";
import { hashToken } from "../utils/crypto";
import { SESSION_COOKIE_NAME, CSRF_HEADER_NAME } from "../constants";
import { AuthenticationError, ForbiddenError } from "../utils/errors";
import { env } from "../config/env";

function safeCompareHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = req.cookies?.[SESSION_COOKIE_NAME];
    if (!token || typeof token !== "string") {
      throw new AuthenticationError();
    }

    const tokenHash = hashToken(token);
    const session = await Session.findOne({
      tokenHash,
      expiresAt: { $gt: new Date() },
    });

    if (!session) {
      throw new AuthenticationError("Session expired or invalid");
    }

    const user = await User.findOne({
      _id: session.userId,
      isActive: true,
    });

    if (!user) {
      throw new AuthenticationError("Account not found or deactivated");
    }

    req.user = user;
    req.sessionId = session._id;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...roles: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AuthenticationError());
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(new ForbiddenError("Insufficient permissions"));
      return;
    }
    next();
  };
}

export async function requireCsrf(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (["GET", "HEAD", "OPTIONS"].includes(req.method)) {
      next();
      return;
    }

    const token = req.cookies?.[SESSION_COOKIE_NAME];
    if (!token || typeof token !== "string") {
      throw new AuthenticationError();
    }

    const csrfToken = req.headers[CSRF_HEADER_NAME];
    if (!csrfToken || typeof csrfToken !== "string") {
      throw new ForbiddenError("CSRF token missing");
    }

    const tokenHash = hashToken(token);
    const session = await Session.findOne({
      tokenHash,
      expiresAt: { $gt: new Date() },
    });

    if (!session) {
      throw new AuthenticationError("Session expired or invalid");
    }

    const csrfHash = hashToken(csrfToken);
    if (!safeCompareHex(csrfHash, session.csrfTokenHash)) {
      throw new ForbiddenError("CSRF token invalid");
    }

    next();
  } catch (err) {
    next(err);
  }
}

export function verifyOrigin(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    next();
    return;
  }

  const origin = req.headers.origin;
  if (origin) {
    const allowedOrigins = new Set([
      env.APP_ORIGIN,
      "http://localhost:5173",
      "http://127.0.0.1:5173",
    ]);
    if (!allowedOrigins.has(origin)) {
      next(new ForbiddenError("Invalid request origin"));
      return;
    }
  }

  next();
}

export function requireJsonContentType(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (["POST", "PUT", "PATCH"].includes(req.method)) {
    const contentType = req.headers["content-type"];
    if (!contentType || !contentType.toLowerCase().includes("application/json")) {
      next(new ForbiddenError("Content-Type must be application/json"));
      return;
    }
  }
  next();
}
