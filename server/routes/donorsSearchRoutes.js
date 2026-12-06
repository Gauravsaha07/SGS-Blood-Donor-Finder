import { Router } from "express";
import { getDonorAiInsights, searchDonors } from "../controllers/searchController.js";
import { protect, requireVerified } from "../middleware/auth.js";
import { aiInsightsLimiter } from "../middleware/rateLimiter.js";
import { validateBody, validateQuery } from "../middleware/validate.js";
import { aiInsightsSchema, searchDonorsQuerySchema } from "../utils/validators.js";

const router = Router();

router.use(protect, requireVerified);

router.get("/search", validateQuery(searchDonorsQuerySchema), searchDonors);
router.post("/ai-insights", aiInsightsLimiter, validateBody(aiInsightsSchema), getDonorAiInsights);

export default router;
