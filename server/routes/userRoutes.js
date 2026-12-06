import { Router } from "express";
import {
  removeAvatar,
  requestPhoneChange,
  updateMe,
  uploadAvatar,
  verifyPhoneChange,
} from "../controllers/userController.js";
import { protect, requireVerified } from "../middleware/auth.js";
import { otpLimiter } from "../middleware/rateLimiter.js";
import { avatarUpload } from "../middleware/upload.js";
import { validateBody } from "../middleware/validate.js";
import {
  requestPhoneChangeSchema,
  updateUserSchema,
  verifyOtpSchema,
} from "../utils/validators.js";

const router = Router();

router.use(protect, requireVerified);

router.patch("/me", validateBody(updateUserSchema), updateMe);
router.post("/me/avatar", avatarUpload.single("avatar"), uploadAvatar);
router.delete("/me/avatar", removeAvatar);
router.post(
  "/me/phone/request-change",
  otpLimiter,
  validateBody(requestPhoneChangeSchema),
  requestPhoneChange
);
router.post("/me/phone/verify", otpLimiter, validateBody(verifyOtpSchema), verifyPhoneChange);

export default router;
