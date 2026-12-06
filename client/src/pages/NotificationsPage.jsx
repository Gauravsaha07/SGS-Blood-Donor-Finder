import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import {
  Bell,
  Check,
  CheckCheck,
  Droplets,
  MessageSquare,
  ShieldCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { donorApi, notificationsApi, requestsApi } from "../api/endpoints";
import { getApiErrorMessage } from "../api/client";
import { ListSkeleton } from "../components/ui/Skeleton";
import { EmptyState } from "../components/ui/EmptyState";
import { BloodGroupBadge, StatusBadge } from "../components/ui/Badge";

export const NotificationsPage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState("all");

  const queryParams =
    filter === "unread"
      ? { unreadOnly: "true" }
      : filter === "blood_request"
        ? { type: "blood_request" }
        : {};

  const { data, isLoading } = useQuery({
    queryKey: ["notifications", filter],
    queryFn: () => notificationsApi.list(queryParams),
  });

  const notifications = data?.notifications || [];

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["notifications"] });
    queryClient.invalidateQueries({ queryKey: ["notifications-unread"] });
    queryClient.invalidateQueries({ queryKey: ["donor-stats"] });
  };

  const markReadMutation = useMutation({
    mutationFn: notificationsApi.markRead,
    onSuccess: invalidateAll,
  });

  const markAllMutation = useMutation({
    mutationFn: notificationsApi.markAllRead,
    onSuccess: () => {
      invalidateAll();
      toast.success("All notifications marked as read.");
    },
  });

  const respondMutation = useMutation({
    mutationFn: ({ requestId, action }) => requestsApi.respond(requestId, action),
    onSuccess: (res, vars) => {
      invalidateAll();
      queryClient.invalidateQueries({ queryKey: ["chats"] });
      if (vars.action === "accept") {
        toast.success("Accepted! Private chat is ready.");
      } else {
        toast.info("Request declined.");
      }
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const confirmAvailabilityMutation = useMutation({
    mutationFn: donorApi.confirmAvailability,
    onSuccess: () => {
      invalidateAll();
      toast.success("Availability confirmed for the next 7 days.");
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-ink">Notifications & Alerts</h1>
          <p className="text-sm text-ink-muted mt-0.5">
            Real-time emergency blood alerts, donor acceptances, and reminders.
          </p>
        </div>

        <button
          type="button"
          onClick={() => markAllMutation.mutate()}
          disabled={markAllMutation.isPending}
          className="focus-ring inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border bg-surface-card text-xs font-bold text-ink hover:border-crimson-500 transition"
        >
          <CheckCheck className="w-4 h-4 text-crimson-600" />
          Mark all as read
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2">
        {[
          { key: "all", label: "All" },
          { key: "unread", label: "Unread" },
          { key: "blood_request", label: "Blood Requests" },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`focus-ring px-4 py-2 rounded-xl text-xs font-bold transition border ${
              filter === tab.key
                ? "bg-crimson-600 text-white border-crimson-600"
                : "bg-surface-card text-ink-muted hover:text-ink"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <ListSkeleton count={4} />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications here"
          description="When nearby patients need your blood group or someone responds to your request, alerts appear here instantly."
        />
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => {
            const isBloodReq = n.type === "blood_request";
            const isPending = n.status === "pending";
            const d = n.data || {};

            return (
              <div
                key={n._id}
                className={`card-surface p-5 transition ${
                  !n.isRead ? "border-crimson-300 dark:border-crimson-800 bg-crimson-50/30 dark:bg-crimson-950/15" : ""
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    {d.bloodGroup ? (
                      <BloodGroupBadge bloodGroup={d.bloodGroup} size="lg" />
                    ) : (
                      <div className="w-11 h-11 rounded-xl bg-crimson-50 dark:bg-crimson-950/50 text-crimson-600 flex items-center justify-center shrink-0">
                        <Droplets className="w-5 h-5" />
                      </div>
                    )}

                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-bold text-ink text-sm sm:text-base">{n.title}</h3>
                        {d.urgency && <StatusBadge status={d.urgency} />}
                        {n.status && n.status !== "pending" && <StatusBadge status={n.status} />}
                        {!n.isRead && (
                          <span className="w-2 h-2 rounded-full bg-crimson-600" title="Unread" />
                        )}
                      </div>
                      <p className="text-sm text-ink-muted">{n.body}</p>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-ink-muted pt-1">
                        <span>
                          {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                        </span>
                        {d.expiresAt && (
                          <span>
                            Needed before {new Date(d.expiresAt).toLocaleString()}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {isBloodReq && isPending && d.requestId && (
                      <>
                        <button
                          type="button"
                          disabled={respondMutation.isPending}
                          onClick={() =>
                            respondMutation.mutate({ requestId: d.requestId, action: "accept" })
                          }
                          className="focus-ring inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Accept
                        </button>
                        <button
                          type="button"
                          disabled={respondMutation.isPending}
                          onClick={() =>
                            respondMutation.mutate({ requestId: d.requestId, action: "decline" })
                          }
                          className="focus-ring inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold text-ink-muted hover:text-ink transition"
                        >
                          <X className="w-3.5 h-3.5" />
                          Decline
                        </button>
                      </>
                    )}

                    {n.type === "still_available" && isPending && (
                      <button
                        type="button"
                        disabled={confirmAvailabilityMutation.isPending}
                        onClick={() => confirmAvailabilityMutation.mutate()}
                        className="focus-ring inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Yes, I&apos;m still available
                      </button>
                    )}

                    {d.conversationId && (
                      <button
                        type="button"
                        onClick={() => navigate(`/app/chats/${d.conversationId}`)}
                        className="focus-ring inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-crimson-600 text-white text-xs font-bold hover:bg-crimson-700 transition"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        Open chat
                      </button>
                    )}

                    {d.requestId && !d.conversationId && (
                      <Link
                        to={`/app/requests/${d.requestId}`}
                        className="focus-ring px-3 py-2 rounded-xl border text-xs font-semibold text-ink hover:border-crimson-500 transition"
                      >
                        View details
                      </Link>
                    )}

                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => markReadMutation.mutate(n._id)}
                        className="text-xs font-semibold text-ink-muted hover:text-ink px-2 py-1"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
