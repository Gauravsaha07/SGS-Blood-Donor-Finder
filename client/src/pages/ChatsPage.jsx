import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import {
  Ban,
  Check,
  CheckCheck,
  ChevronLeft,
  Flag,
  Lock,
  MessageSquare,
  Send,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";
import { chatApi } from "../api/endpoints";
import { getApiErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import { Avatar } from "../components/ui/Avatar";
import { BloodGroupBadge } from "../components/ui/Badge";
import { EmptyState } from "../components/ui/EmptyState";
import { ListSkeleton } from "../components/ui/Skeleton";

export const ChatsPage = () => {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { socket } = useSocket();
  const queryClient = useQueryClient();

  const [messages, setMessages] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [text, setText] = useState("");
  const [otherTyping, setOtherTyping] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("Inappropriate behavior");
  const [reportDetails, setReportDetails] = useState("");

  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const currentUserId = String(user?.id || user?._id || "");

  const { data: convListData, isLoading: loadingList } = useQuery({
    queryKey: ["chats"],
    queryFn: chatApi.conversations,
  });

  const conversations = convListData?.conversations || [];

  const { data: threadData, isLoading: loadingThread } = useQuery({
    queryKey: ["chat-thread", conversationId],
    queryFn: () => chatApi.messages(conversationId),
    enabled: Boolean(conversationId),
  });

  const activeConv = threadData?.conversation || null;

  useEffect(() => {
    if (threadData?.messages) {
      setMessages(threadData.messages);
      setHasMore(Boolean(threadData.hasMore));
    }
  }, [threadData]);

  // Join conversation room & mark as read
  useEffect(() => {
    if (!conversationId) return;
    chatApi.markRead(conversationId).then(() => {
      queryClient.invalidateQueries({ queryKey: ["chats"] });
    }).catch(() => {});

    if (socket) {
      socket.emit("conversation:join", { conversationId });
      socket.emit("message:seen", { conversationId });
    }
  }, [conversationId, socket, queryClient]);

  // Real-time socket listeners
  useEffect(() => {
    if (!socket) return;

    const handleNewMessage = (payload) => {
      queryClient.invalidateQueries({ queryKey: ["chats"] });
      if (payload.conversationId !== conversationId) return;

      setMessages((prev) => {
        if (prev.some((m) => m._id === payload.message._id)) return prev;
        if (payload.clientTempId) {
          const filtered = prev.filter((m) => m._id !== payload.clientTempId);
          return [...filtered, payload.message];
        }
        return [...prev, payload.message];
      });

      if (String(payload.message.sender) !== currentUserId) {
        socket.emit("message:seen", { conversationId });
      }
    };

    const handleTyping = ({ conversationId: cid, userId: uid, isTyping }) => {
      if (cid === conversationId && uid !== currentUserId) {
        setOtherTyping(Boolean(isTyping));
      }
    };

    const handleSeen = ({ conversationId: cid, seenBy, seenAt }) => {
      if (cid !== conversationId || seenBy === currentUserId) return;
      setMessages((prev) =>
        prev.map((m) =>
          String(m.sender) === currentUserId && !m.seenAt ? { ...m, seenAt } : m
        )
      );
    };

    const handlePresence = () => {
      queryClient.invalidateQueries({ queryKey: ["chats"] });
      if (conversationId) {
        queryClient.invalidateQueries({ queryKey: ["chat-thread", conversationId] });
      }
    };

    socket.on("message:new", handleNewMessage);
    socket.on("typing", handleTyping);
    socket.on("message:seen", handleSeen);
    socket.on("presence", handlePresence);

    return () => {
      socket.off("message:new", handleNewMessage);
      socket.off("typing", handleTyping);
      socket.off("message:seen", handleSeen);
      socket.off("presence", handlePresence);
    };
  }, [socket, conversationId, currentUserId, queryClient]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, otherTyping]);

  const loadOlderMessages = async () => {
    if (!conversationId || !messages[0] || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const older = await chatApi.messages(conversationId, {
        before: messages[0].createdAt,
        limit: 30,
      });
      setMessages((prev) => [...(older.messages || []), ...prev]);
      setHasMore(Boolean(older.hasMore));
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoadingOlder(false);
    }
  };

  const handleTextChange = (val) => {
    setText(val);
    if (!socket || !conversationId) return;
    socket.emit("typing:start", { conversationId });
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit("typing:stop", { conversationId });
    }, 1500);
  };

  const handleSend = (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || !conversationId || !socket) return;

    const tempId = `temp-${Date.now()}`;
    const optimistic = {
      _id: tempId,
      conversation: conversationId,
      sender: currentUserId,
      text: trimmed,
      type: "text",
      createdAt: new Date().toISOString(),
      deliveredAt: null,
      seenAt: null,
    };

    setMessages((prev) => [...prev, optimistic]);
    setText("");
    socket.emit("typing:stop", { conversationId });

    socket.emit(
      "message:send",
      { conversationId, text: trimmed, clientTempId: tempId },
      (ack) => {
        if (!ack?.ok) {
          setMessages((prev) => prev.filter((m) => m._id !== tempId));
          toast.error(ack?.error || "Failed to send message.");
        } else {
          setMessages((prev) =>
            prev.map((m) => (m._id === tempId ? ack.message : m))
          );
          queryClient.invalidateQueries({ queryKey: ["chats"] });
        }
      }
    );
  };

  const blockMutation = useMutation({
    mutationFn: () => chatApi.block(conversationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["chat-thread", conversationId] });
      queryClient.invalidateQueries({ queryKey: ["chats"] });
      toast.success("User blocked from this conversation.");
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const reportMutation = useMutation({
    mutationFn: () =>
      chatApi.report({
        conversationId,
        reason: reportReason,
        details: reportDetails,
      }),
    onSuccess: () => {
      setReportOpen(false);
      setReportDetails("");
      toast.success("Report submitted. Thank you.");
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold text-ink">Coordination Chats</h1>
        <p className="text-xs text-ink-muted">
          Private chats open automatically when a donor accepts a request.
        </p>
      </div>

      <div className="card-surface overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[540px] max-h-[75vh]">
        {/* Conversation List */}
        <div
          className={`lg:col-span-4 border-r overflow-y-auto ${
            conversationId ? "hidden lg:block" : "block"
          }`}
        >
          <div className="p-3.5 border-b font-bold text-xs uppercase tracking-wider text-ink-muted">
            Active Threads ({conversations.length})
          </div>
          {loadingList ? (
            <div className="p-4">
              <ListSkeleton count={3} />
            </div>
          ) : conversations.length === 0 ? (
            <div className="p-6 text-center text-sm text-ink-muted">
              No chats yet. Accept a blood request or wait for a donor to accept yours.
            </div>
          ) : (
            <div className="divide-y">
              {conversations.map((c) => {
                const selected = c.id === conversationId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => navigate(`/app/chats/${c.id}`)}
                    className={`w-full text-left p-4 flex items-start gap-3 transition hover:bg-surface-muted/60 ${
                      selected ? "bg-crimson-50/70 dark:bg-crimson-950/30" : ""
                    }`}
                  >
                    <Avatar
                      src={c.otherUser?.avatar?.url}
                      name={c.otherUser?.name}
                      online={c.otherUser?.isOnline}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm text-ink truncate">
                          {c.otherUser?.name}
                        </span>
                        {c.unreadCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-crimson-600 text-white text-[10px] font-bold">
                            {c.unreadCount}
                          </span>
                        )}
                      </div>
                      {c.request && (
                        <p className="text-[11px] font-semibold text-crimson-600 truncate">
                          {c.request.bloodGroup} • {c.request.hospitalName}
                        </p>
                      )}
                      <p className="text-xs text-ink-muted truncate mt-0.5">{c.lastMessage}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Message Thread */}
        <div
          className={`lg:col-span-8 flex flex-col ${
            conversationId ? "flex" : "hidden lg:flex"
          }`}
        >
          {!conversationId ? (
            <div className="flex-1 flex items-center justify-center p-8">
              <EmptyState
                icon={MessageSquare}
                title="Select a conversation"
                description="Choose a donor or patient coordination thread from the left to start messaging."
              />
            </div>
          ) : loadingThread ? (
            <div className="p-6">
              <ListSkeleton count={3} />
            </div>
          ) : !activeConv ? (
            <div className="p-8 text-center text-sm text-ink-muted">
              Conversation not found or you are not authorized to view it.
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <div className="p-4 border-b flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => navigate("/app/chats")}
                    className="lg:hidden p-1.5 rounded-lg border text-ink"
                    aria-label="Back to chats"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <Avatar
                    src={activeConv.otherUser?.avatar?.url}
                    name={activeConv.otherUser?.name}
                    online={activeConv.otherUser?.isOnline}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="font-bold text-sm text-ink truncate">
                        {activeConv.otherUser?.name}
                      </h2>
                      {activeConv.request?.bloodGroup && (
                        <BloodGroupBadge bloodGroup={activeConv.request.bloodGroup} />
                      )}
                    </div>
                    <p className="text-[11px] text-ink-muted truncate">
                      {activeConv.otherUser?.isOnline
                        ? "Online now"
                        : activeConv.otherUser?.lastSeenAt
                          ? `Last seen ${formatDistanceToNow(new Date(activeConv.otherUser.lastSeenAt), { addSuffix: true })}`
                          : activeConv.otherUser?.city}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!activeConv.isBlocked && (
                    <button
                      type="button"
                      onClick={() => blockMutation.mutate()}
                      disabled={blockMutation.isPending}
                      className="focus-ring inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-semibold text-ink-muted hover:text-red-600 transition"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      Block
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setReportOpen(true)}
                    className="focus-ring inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-semibold text-ink-muted hover:text-amber-600 transition"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    Report
                  </button>
                </div>
              </div>

              {/* Privacy Notice */}
              <div className="px-4 py-2 bg-amber-50/80 dark:bg-amber-950/30 border-b text-[11px] font-medium text-amber-900 dark:text-amber-200 flex items-center gap-2">
                <Lock className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                Share your phone number only if you are comfortable.
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-surface-muted/30">
                {hasMore && (
                  <div className="text-center">
                    <button
                      type="button"
                      disabled={loadingOlder}
                      onClick={loadOlderMessages}
                      className="text-xs font-bold text-crimson-600 hover:underline px-3 py-1 rounded-lg bg-surface-card border"
                    >
                      {loadingOlder ? "Loading..." : "Load older messages"}
                    </button>
                  </div>
                )}

                {messages.map((m) => {
                  if (m.type === "system") {
                    return (
                      <div key={m._id} className="text-center my-2">
                        <span className="inline-block px-3 py-1.5 rounded-xl bg-surface-card border text-[11px] text-ink-muted max-w-md">
                          {m.text}
                        </span>
                      </div>
                    );
                  }

                  const isMine = String(m.sender) === currentUserId;
                  return (
                    <div
                      key={m._id}
                      className={`flex ${isMine ? "justify-end" : "justify-start"}`}
                    >
                      <div
                        className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                          isMine
                            ? "bg-crimson-600 text-white rounded-br-sm"
                            : "bg-surface-card border text-ink rounded-bl-sm"
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words">{m.text}</p>
                        <div
                          className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                            isMine ? "text-crimson-100" : "text-ink-muted"
                          }`}
                        >
                          <span>
                            {new Date(m.createdAt).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                          {isMine &&
                            (m.seenAt ? (
                              <CheckCheck className="w-3.5 h-3.5 text-sky-200" />
                            ) : (
                              <Check className="w-3.5 h-3.5" />
                            ))}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {otherTyping && (
                  <p className="text-xs italic text-ink-muted">
                    {activeConv.otherUser?.name} is typing...
                  </p>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Composer */}
              {activeConv.isBlocked ? (
                <div className="p-4 border-t bg-red-50 dark:bg-red-950/30 text-xs font-semibold text-red-700 dark:text-red-300 flex items-center justify-center gap-2">
                  <ShieldAlert className="w-4 h-4" />
                  Messaging has been disabled in this conversation.
                </div>
              ) : (
                <form onSubmit={handleSend} className="p-3 border-t bg-surface-card flex gap-2">
                  <input
                    type="text"
                    maxLength={1000}
                    value={text}
                    onChange={(e) => handleTextChange(e.target.value)}
                    placeholder="Type a message (e.g. gate number or ETA)..."
                    className="focus-ring flex-1 px-4 py-2.5 rounded-xl border bg-surface text-sm text-ink"
                  />
                  <button
                    type="submit"
                    disabled={!text.trim()}
                    aria-label="Send message"
                    className="focus-ring px-4 py-2.5 rounded-xl bg-crimson-600 text-white font-bold text-sm hover:bg-crimson-700 disabled:opacity-50 transition inline-flex items-center gap-1.5"
                  >
                    <Send className="w-4 h-4" />
                    <span className="hidden sm:inline">Send</span>
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </div>

      {/* Report Modal */}
      {reportOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="card-surface max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-extrabold text-ink">Report User</h3>
            <div>
              <label className="block text-xs font-bold text-ink mb-1">Reason</label>
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className="focus-ring w-full px-3 py-2 rounded-xl border bg-surface-card text-sm text-ink"
              >
                <option value="Inappropriate behavior">Inappropriate behavior</option>
                <option value="Asking for money / compensation">Asking for money / compensation</option>
                <option value="Spam or fake request">Spam or fake request</option>
                <option value="Harassment">Harassment</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-ink mb-1">Details (optional)</label>
              <textarea
                rows={3}
                maxLength={800}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="Describe what happened..."
                className="focus-ring w-full px-3 py-2 rounded-xl border bg-surface-card text-sm text-ink"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="px-4 py-2 rounded-xl border text-xs font-bold text-ink-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={reportMutation.isPending}
                onClick={() => reportMutation.mutate()}
                className="px-4 py-2 rounded-xl bg-crimson-600 text-white text-xs font-bold hover:bg-crimson-700"
              >
                {reportMutation.isPending ? "Submitting..." : "Submit Report"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
