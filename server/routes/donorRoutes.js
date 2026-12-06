import { Router } from "express";
import {
  confirmAvailability,
  getDonationHistory,
  getDonorProfile,
  getDonorStats,
  toggleAvailability,
  updateDonorProfile,
  upgradeToDonor,
} from "../controllers/donorController.js";
import { protect, requireDonor, requireVerified } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import {
  availabilityToggleSchema,
  donorUpgradeSchema,
  updateDonorProfileSchema,
} from "../utils/validators.js";

const router = Router();

router.use(protect, requireVerified);

router.post("/upgrade", validateBody(donorUpgradeSchema), upgradeToDonor);

router.get("/profile", requireDonor, getDonorProfile);
router.patch("/profile", requireDonor, validateBody(updateDonorProfileSchema), updateDonorProfile);
router.patch(
  "/availability",
  requireDonor,
  validateBody(availabilityToggleSchema),
  toggleAvailability
);
router.post("/availability/confirm", requireDonor, confirmAvailability);
router.get("/stats", requireDonor, getDonorStats);
router.get("/history", requireDonor, getDonationHistory);

export default router;
