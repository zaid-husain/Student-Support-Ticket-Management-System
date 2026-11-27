import { Router, Request, Response } from "express";
import mongoose from "mongoose";

const router = Router();

router.get("/health", (_req: Request, res: Response) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

router.get("/ready", (_req: Request, res: Response) => {
  const dbState = mongoose.connection.readyState;
  const isReady = dbState === 1;
  res.status(isReady ? 200 : 503).json({
    status: isReady ? "ready" : "not ready",
    database: isReady ? "connected" : "disconnected",
  });
});

export default router;
