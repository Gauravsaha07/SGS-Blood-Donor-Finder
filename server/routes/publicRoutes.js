import { Router } from "express";
import { getHealth, getPublicStats } from "../controllers/publicController.js";

const router = Router();

router.get("/health", getHealth);
router.get("/public/stats", getPublicStats);

export default router;
