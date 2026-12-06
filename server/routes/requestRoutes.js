import { Router } from "express";
import {
  cancelRequest,
  confirmDonation,
  createBloodRequest,
  getMyRequests,
  getRequestById,
  notifyDonorDirect,
  respondToRequest,
} from "../controllers/requestController.js";
import { protect, requireDonor, requireVerified } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import {
  confirmDonationSchema,
  createBloodRequestSchema,
  notifyDonorSchema,
  respondToRequestSchema,
} from "../utils/validators.js";

const router = Router();

router.use(protect, requireVerified);

router.post("/", validateBody(createBloodRequestSchema), createBloodRequest);
router.get("/mine", getMyRequests);
router.get("/:id", getRequestById);
router.patch("/:id/cancel", cancelRequest);
router.post("/:id/respond", requireDonor, validateBody(respondToRequestSchema), respondToRequest);
router.post("/:id/confirm-donation", validateBody(confirmDonationSchema), confirmDonation);
router.post("/:id/notify-donor", validateBody(notifyDonorSchema), notifyDonorDirect);

export default router;
