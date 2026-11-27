import { Request, Response, NextFunction } from "express";
import { Types } from "mongoose";
import { IUser } from "../models/User";

// Extend Express Request
declare global {
  namespace Express {
    interface Request {
      user?: IUser;
      sessionId?: Types.ObjectId;
      requestId?: string;
    }
  }
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  code?: string;
  errors?: Array<{ field: string; message: string }>;
}

export type AsyncHandler = (
  req: Request,
  res: Response,
  next: NextFunction
) => Promise<void>;
