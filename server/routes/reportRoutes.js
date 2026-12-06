import { Router } from "express";
import { reportChatUser } from "../controllers/chatController.js";
import { protect, requireVerified } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { reportChatSchema } from "../utils/validators.js";

const router = Router();

router.use(protect, requireVerified);
router.post("/", validateBody(reportChatSchema), reportChatUser);

export default router;
