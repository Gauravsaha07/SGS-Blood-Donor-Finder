import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import Report from "../models/Report.js";
import User from "../models/User.js";
import { ApiError, sendSuccess } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const formatConversationForUser = (convDoc, currentUserId, onlineUsersSet) => {
  const conv = convDoc.toObject ? convDoc.toObject() : convDoc;
  const uid = String(currentUserId);
  const isDonor = String(conv.donor?._id || conv.donor) === uid;
  const other = isDonor ? conv.requester : conv.donor;
  const unreadMap = conv.unreadCounts instanceof Map
    ? Object.fromEntries(conv.unreadCounts)
    : conv.unreadCounts || {};

  return {
    id: String(conv._id),
    request: conv.request
      ? {
          id: String(conv.request._id || conv.request),
          patientName: conv.request.patientName,
          bloodGroup: conv.request.bloodGroup,
          status: conv.request.status,
          hospitalName: conv.request.hospital?.name,
          city: conv.request.hospital?.city,
        }
      : null,
    otherUser: other
      ? {
          id: String(other._id),
          name: other.name,
          city: other.city,
          avatar: { url: other.avatar?.url || "" },
          role: other.role,
          lastSeenAt: other.lastSeenAt,
          isOnline: onlineUsersSet ? onlineUsersSet.has(String(other._id)) : false,
        }
      : null,
    lastMessage: conv.lastMessage || "",
    lastMessageAt: conv.lastMessageAt,
    unreadCount: Number(unreadMap[uid] || 0),
    blockedBy: (conv.blockedBy || []).map(String),
    isBlocked: (conv.blockedBy || []).length > 0,
    createdAt: conv.createdAt,
  };
};

export const getConversations = asyncHandler(async (req, res) => {
  const conversations = await Conversation.find({ participants: req.user._id })
    .sort({ lastMessageAt: -1 })
    .populate("donor", "name city avatar role lastSeenAt")
    .populate("requester", "name city avatar role lastSeenAt")
    .populate("request", "patientName bloodGroup status hospital.name hospital.city");

  const onlineUsersSet = req.app.get("onlineUsers");
  const formatted = conversations.map((c) =>
    formatConversationForUser(c, req.user._id, onlineUsersSet)
  );

  return sendSuccess(res, 200, "Conversations fetched.", {
    conversations: formatted,
  });
});

export const getConversationMessages = asyncHandler(async (req, res) => {
  const conversation = await Conversation.findById(req.params.id)
    .populate("donor", "name city avatar role lastSeenAt")
    .populate("requester", "name city avatar role lastSeenAt")
    .populate("request", "patientName bloodGroup status hospital.name hospital.city");

  if (!conversation) {
    throw new ApiError(404, "Conversation not found.", "CONVERSATION_NOT_FOUND");
  }

  const uid = String(req.user._id);
  if (!conversation.participants.map(String).includes(uid)) {
    throw new ApiError(403, "You are not a participant in this conversation.", "FORBIDDEN");
  }

  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 30));
  const msgFilter = { conversation: conversation._id };
  if (req.query.before) {
    msgFilter.createdAt = { $lt: new Date(req.query.before) };
  }

  const messagesDesc = await Message.find(msgFilter)
    .sort({ createdAt: -1 })
    .limit(limit + 1);

  const hasMore = messagesDesc.length > limit;
  const sliced = hasMore ? messagesDesc.slice(0, limit) : messagesDesc;
  const messages = sliced.reverse();

  const onlineUsersSet = req.app.get("onlineUsers");

  return sendSuccess(res, 200, "Messages fetched.", {
    conversation: formatConversationForUser(conversation, req.user._id, onlineUsersSet),
    messages,
    hasMore,
  });
});

export const markConversationRead = asyncHandler(async (req, res) => {
  const conversation = await Conversation.findById(req.params.id);
  if (!conversation) {
    throw new ApiError(404, "Conversation not found.", "CONVERSATION_NOT_FOUND");
  }

  const uid = String(req.user._id);
  if (!conversation.participants.map(String).includes(uid)) {
    throw new ApiError(403, "You are not a participant in this conversation.", "FORBIDDEN");
  }

  const seenAt = new Date();
  await Message.updateMany(
    {
      conversation: conversation._id,
      sender: { $ne: req.user._id },
      seenAt: null,
    },
    { $set: { seenAt } }
  );

  await Conversation.updateOne(
    { _id: conversation._id },
    { $set: { [`unreadCounts.${uid}`]: 0 } }
  );

  const io = req.app.get("io");
  if (io) {
    io.to(`conv:${String(conversation._id)}`).emit("message:seen", {
      conversationId: String(conversation._id),
      seenBy: uid,
      seenAt,
    });
  }

  return sendSuccess(res, 200, "Conversation marked as read.");
});

export const blockConversationUser = asyncHandler(async (req, res) => {
  const conversation = await Conversation.findById(req.params.id);
  if (!conversation) {
    throw new ApiError(404, "Conversation not found.", "CONVERSATION_NOT_FOUND");
  }

  const uid = String(req.user._id);
  if (!conversation.participants.map(String).includes(uid)) {
    throw new ApiError(403, "You are not a participant in this conversation.", "FORBIDDEN");
  }

  const otherId = conversation.participants.map(String).find((p) => p !== uid);

  await Conversation.updateOne(
    { _id: conversation._id },
    { $addToSet: { blockedBy: req.user._id } }
  );

  if (otherId) {
    await User.updateOne(
      { _id: req.user._id },
      { $addToSet: { blockedUsers: otherId } }
    );
  }

  const updated = await Conversation.findById(conversation._id);

  return sendSuccess(res, 200, "User has been blocked from sending messages in this chat.", {
    blockedBy: (updated.blockedBy || []).map(String),
  });
});

export const reportChatUser = asyncHandler(async (req, res) => {
  const { conversationId, reason, details } = req.body;
  const conversation = await Conversation.findById(conversationId);

  if (!conversation) {
    throw new ApiError(404, "Conversation not found.", "CONVERSATION_NOT_FOUND");
  }

  const uid = String(req.user._id);
  if (!conversation.participants.map(String).includes(uid)) {
    throw new ApiError(403, "You are not a participant in this conversation.", "FORBIDDEN");
  }

  const otherId = conversation.participants.map(String).find((p) => p !== uid);
  const report = await Report.create({
    reporter: req.user._id,
    reportedUser: otherId,
    conversation: conversation._id,
    reason,
    details: details || "",
  });

  return sendSuccess(res, 201, "Report submitted. Thank you for helping keep BloodConnect safe.", {
    report,
  });
});
