import { Router } from "express";
import * as authController from "../controllers/authController";
import { requireAuth, requireCsrf } from "../middleware/auth";
import { validateRequest } from "../middleware/validation";
import { loginSchema, registerSchema } from "../validators/schemas";
import { loginLimiter, signupLimiter } from "../middleware/rateLimit";

const router = Router();

router.post(
  "/login",
  loginLimiter,
  validateRequest(loginSchema),
  authController.login
);

router.post(
  "/register",
  signupLimiter,
  validateRequest(registerSchema),
  authController.register
);

router.post("/logout", requireAuth, requireCsrf, authController.logout);

router.get("/me", requireAuth, authController.getMe);

router.get("/csrf", authController.getCsrf);

export default router;
