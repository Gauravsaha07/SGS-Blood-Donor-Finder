import cookie from "cookie";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { AUTH_COOKIE_NAME } from "../middleware/auth.js";
import User from "../models/User.js";
import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import { sanitizeText } from "../utils/sanitize.js";

// Track active socket IDs per userId
const userSockets = new Map();
const onlineUsers = new Set();

const addUserSocket = (userId, socketId) => {
  if (!userSockets.has(userId)) {
    userSockets.set(userId, new Set());
  }
  userSockets.get(userId).add(socketId);
  onlineUsers.add(userId);
};

const removeUserSocket = (userId, socketId) => {
  const set = userSockets.get(userId);
  if (!set) return false;
  set.delete(socketId);
  if (set.size === 0) {
    userSockets.delete(userId);
    onlineUsers.delete(userId);
    return true;
  }
  return false;
};

export const initSocketServer = (io, app) => {
  app.set("io", io);
  app.set("onlineUsers", onlineUsers);

  io.use(async (socket, next) => {
    try {
      const rawCookies = socket.handshake.headers?.cookie || "";
      const parsed = cookie.parse(rawCookies);
      const token = parsed[AUTH_COOKIE_NAME];
      if (!token) {
        return next(new Error("Authentication required"));
      }

      const decoded = jwt.verify(token, env.JWT_SECRET);
      const user = await User.findById(decoded.sub).select("name role phoneVerified isActive");
      if (!user || !user.isActive || !user.phoneVerified) {
        return next(new Error("Unauthorized"));
      }

      socket.userId = String(user._id);
      socket.user = user;
      next();
    } catch {
      next(new Error("Authentication failed"));
    }
  });

  io.on("connection", async (socket) => {
    const userId = socket.userId;
    addUserSocket(userId, socket.id);
    socket.join(`user:${userId}`);

    // Rate limit message sending per socket: max 20 messages per 10 seconds
    const msgTimestamps = [];

    // Notify partners of online presence
    try {
      const convs = await Conversation.find({ participants: userId }).select("participants");
      const partnerIds = new Set();
      for (const c of convs) {
        for (const p of c.participants) {
          if (String(p) !== userId) partnerIds.add(String(p));
        }
      }
      for (const pid of partnerIds) {
        io.to(`user:${pid}`).emit("presence", {
          userId,
          isOnline: true,
          lastSeenAt: new Date().toISOString(),
        });
      }
    } catch {
      // ignore presence error
    }

    socket.on("conversation:join", async ({ conversationId } = {}) => {
      if (!conversationId) return;
      try {
        const conv = await Conversation.findById(conversationId).select("participants");
        if (!conv || !conv.participants.map(String).includes(userId)) return;
        socket.join(`conv:${String(conv._id)}`);
      } catch {
        // ignore invalid id
      }
    });

    socket.on("typing:start", async ({ conversationId } = {}) => {
      if (!conversationId) return;
      try {
        const conv = await Conversation.findById(conversationId).select("participants");
        if (!conv || !conv.participants.map(String).includes(userId)) return;
        socket.to(`conv:${String(conv._id)}`).emit("typing", {
          conversationId: String(conv._id),
          userId,
          isTyping: true,
        });
      } catch {
        // ignore
      }
    });

    socket.on("typing:stop", async ({ conversationId } = {}) => {
      if (!conversationId) return;
      try {
        const conv = await Conversation.findById(conversationId).select("participants");
        if (!conv || !conv.participants.map(String).includes(userId)) return;
        socket.to(`conv:${String(conv._id)}`).emit("typing", {
          conversationId: String(conv._id),
          userId,
          isTyping: false,
        });
      } catch {
        // ignore
      }
    });

    socket.on("message:seen", async ({ conversationId } = {}) => {
      if (!conversationId) return;
      try {
        const conv = await Conversation.findById(conversationId).select("participants");
        if (!conv || !conv.participants.map(String).includes(userId)) return;

        const seenAt = new Date();
        await Message.updateMany(
          { conversation: conv._id, sender: { $ne: userId }, seenAt: null },
          { $set: { seenAt } }
        );
        await Conversation.updateOne(
          { _id: conv._id },
          { $set: { [`unreadCounts.${userId}`]: 0 } }
        );

        io.to(`conv:${String(conv._id)}`).emit("message:seen", {
          conversationId: String(conv._id),
          seenBy: userId,
          seenAt,
        });
      } catch {
        // ignore
      }
    });

    socket.on("message:send", async ({ conversationId, text, clientTempId } = {}, ack) => {
      const sendAck = typeof ack === "function" ? ack : () => {};

      const nowMs = Date.now();
      while (msgTimestamps.length > 0 && nowMs - msgTimestamps[0] > 10000) {
        msgTimestamps.shift();
      }
      if (msgTimestamps.length >= 20) {
        return sendAck({ ok: false, error: "You are sending messages too fast." });
      }
      msgTimestamps.push(nowMs);

      const cleanText = sanitizeText(String(text || ""));
      if (!cleanText || cleanText.length > 1000) {
        return sendAck({ ok: false, error: "Message must be between 1 and 1000 characters." });
      }

      try {
        const conv = await Conversation.findById(conversationId);
        if (!conv || !conv.participants.map(String).includes(userId)) {
          return sendAck({ ok: false, error: "Not authorized for this conversation." });
        }

        if ((conv.blockedBy || []).length > 0) {
          return sendAck({ ok: false, error: "Messaging is blocked in this conversation." });
        }

        const otherId = conv.participants.map(String).find((p) => p !== userId);
        const now = new Date();
        const message = await Message.create({
          conversation: conv._id,
          sender: userId,
          text: cleanText,
          type: "text",
          deliveredAt: now,
        });

        await Conversation.updateOne(
          { _id: conv._id },
          {
            $set: {
              lastMessage: cleanText,
              lastMessageAt: now,
            },
            ...(otherId ? { $inc: { [`unreadCounts.${otherId}`]: 1 } } : {}),
          }
        );

        const payload = {
          conversationId: String(conv._id),
          clientTempId: clientTempId || null,
          message,
        };

        io.to(`conv:${String(conv._id)}`).emit("message:new", payload);
        if (otherId) {
          io.to(`user:${otherId}`).emit("message:new", payload);
        }

        sendAck({ ok: true, message });
      } catch {
        sendAck({ ok: false, error: "Failed to send message." });
      }
    });

    socket.on("disconnect", async () => {
      const wentOffline = removeUserSocket(userId, socket.id);
      const lastSeenAt = new Date();
      if (wentOffline) {
        await User.updateOne({ _id: userId }, { $set: { lastSeenAt } }).catch(() => {});
        try {
          const convs = await Conversation.find({ participants: userId }).select("participants");
          const partnerIds = new Set();
          for (const c of convs) {
            for (const p of c.participants) {
              if (String(p) !== userId) partnerIds.add(String(p));
            }
          }
          for (const pid of partnerIds) {
            io.to(`user:${pid}`).emit("presence", {
              userId,
              isOnline: false,
              lastSeenAt: lastSeenAt.toISOString(),
            });
          }
        } catch {
          // ignore
        }
      }
    });
  });
};
