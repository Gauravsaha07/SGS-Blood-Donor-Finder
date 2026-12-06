import { Router } from "express";
import {
  changePassword,
  getMe,
  login,
  logout,
  register,
  resendOtp,
  verifyOtp,
} from "../controllers/authController.js";
import { protect } from "../middleware/auth.js";
import { authLimiter, otpLimiter } from "../middleware/rateLimiter.js";
import { validateBody } from "../middleware/validate.js";
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  resendOtpSchema,
  verifyOtpSchema,
} from "../utils/validators.js";

const router = Router();

router.post("/register", authLimiter, validateBody(registerSchema), register);
router.post("/login", authLimiter, validateBody(loginSchema), login);
router.post("/logout", logout);
router.get("/me", protect, getMe);
router.post("/verify-otp", protect, otpLimiter, validateBody(verifyOtpSchema), verifyOtp);
router.post("/resend-otp", protect, otpLimiter, validateBody(resendOtpSchema), resendOtp);
router.patch("/change-password", protect, validateBody(changePasswordSchema), changePassword);

export default router;
