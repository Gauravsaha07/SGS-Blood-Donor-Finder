import { Router } from "express";
import {
  blockConversationUser,
  getConversationMessages,
  getConversations,
  markConversationRead,
} from "../controllers/chatController.js";
import { protect, requireVerified } from "../middleware/auth.js";

const router = Router();

router.use(protect, requireVerified);

router.get("/", getConversations);
router.get("/:id/messages", getConversationMessages);
router.patch("/:id/read", markConversationRead);
router.post("/:id/block", blockConversationUser);

export default router;
