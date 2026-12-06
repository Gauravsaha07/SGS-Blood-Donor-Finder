import Notification from "../models/Notification.js";
import { ApiError, sendSuccess } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const getNotifications = asyncHandler(async (req, res) => {
  const filter = { user: req.user._id };
  if (req.query.type) {
    filter.type = req.query.type;
  }
  if (req.query.unreadOnly === "true") {
    filter.isRead = false;
  }

  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 30));
  const notifications = await Notification.find(filter)
    .sort({ createdAt: -1 })
    .limit(limit);

  const unreadCount = await Notification.countDocuments({
    user: req.user._id,
    isRead: false,
  });

  return sendSuccess(res, 200, "Notifications fetched.", {
    notifications,
    unreadCount,
  });
});

export const getUnreadCount = asyncHandler(async (req, res) => {
  const count = await Notification.countDocuments({
    user: req.user._id,
    isRead: false,
  });

  return sendSuccess(res, 200, "Unread notification count fetched.", { count });
});

export const markAsRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    { $set: { isRead: true } },
    { new: true }
  );

  if (!notification) {
    throw new ApiError(404, "Notification not found.", "NOTIFICATION_NOT_FOUND");
  }

  return sendSuccess(res, 200, "Notification marked as read.", { notification });
});

export const markAllAsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    { user: req.user._id, isRead: false },
    { $set: { isRead: true } }
  );

  return sendSuccess(res, 200, "All notifications marked as read.");
});
