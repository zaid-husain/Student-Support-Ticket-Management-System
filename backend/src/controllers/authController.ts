import { Request, Response, NextFunction } from "express";
import * as authService from "../services/authService";
import { SESSION_COOKIE_NAME } from "../constants";
import { env } from "../config/env";

export async function login(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { email, password } = req.body;
    const previousToken = req.cookies?.[SESSION_COOKIE_NAME];
    const { user, tokens } = await authService.loginUser(
      email,
      password,
      typeof previousToken === "string" ? previousToken : undefined
    );

    res.cookie(SESSION_COOKIE_NAME, tokens.sessionToken, {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: env.SESSION_TTL_HOURS * 60 * 60 * 1000,
      path: "/",
    });

    res.json({
      success: true,
      message: "Login successful",
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
        csrfToken: tokens.csrfToken,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function logout(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = req.cookies?.[SESSION_COOKIE_NAME];
    if (token && typeof token === "string") {
      await authService.logoutUser(token);
    }

    res.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    });

    res.json({ success: true, message: "Logged out successfully" });
  } catch (err) {
    next(err);
  }
}

export async function getMe(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = req.user!;
    res.json({
      success: true,
      message: "User retrieved",
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function register(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { name, email, password, role } = req.body;
    const { user, tokens } = await authService.registerUser(name, email, password, role);

    res.cookie(SESSION_COOKIE_NAME, tokens.sessionToken, {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: env.SESSION_TTL_HOURS * 60 * 60 * 1000,
      path: "/",
    });

    res.status(201).json({
      success: true,
      message: "Account created successfully",
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
        csrfToken: tokens.csrfToken,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getCsrf(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = req.cookies?.[SESSION_COOKIE_NAME];
    if (!token || typeof token !== "string") {
      res.status(401).json({
        success: false,
        code: "AUTHENTICATION_REQUIRED",
        message: "Not authenticated",
      });
      return;
    }
    const csrfToken = await authService.getCsrfToken(token);
    res.json({
      success: true,
      message: "CSRF token generated",
      data: { csrfToken },
    });
  } catch (err) {
    next(err);
  }
}
