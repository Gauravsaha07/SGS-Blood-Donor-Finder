import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Clock,
  MessageSquare,
  Radio,
  Search,
  Users,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { requestsApi } from "../api/endpoints";
import { getApiErrorMessage } from "../api/client";
import { Avatar } from "../components/ui/Avatar";
import { BloodGroupBadge, StatusBadge } from "../components/ui/Badge";
import { CardSkeleton } from "../components/ui/Skeleton";

export const RequestDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["request-detail", id],
    queryFn: () => requestsApi.getById(id),
    refetchInterval: 20000,
  });

  const cancelMutation = useMutation({
    mutationFn: () => requestsApi.cancel(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["request-detail", id] });
      queryClient.invalidateQueries({ queryKey: ["my-requests"] });
      toast.success("Blood request cancelled.");
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const confirmMutation = useMutation({
    mutationFn: ({ donorId }) => requestsApi.confirmDonation(id, { donorId, units: 1 }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["request-detail", id] });
      queryClient.invalidateQueries({ queryKey: ["my-requests"] });
      toast.success("Donation confirmed! Donor records updated automatically.");
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  const respondMutation = useMutation({
    mutationFn: (action) => requestsApi.respond(id, action),
    onSuccess: (res, action) => {
      queryClient.invalidateQueries({ queryKey: ["request-detail", id] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      if (action === "accept" && res.conversationId) {
        toast.success("Request accepted! Opening coordination chat.");
        navigate(`/app/chats/${res.conversationId}`);
      } else {
        toast.success("Response updated.");
      }
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }

  const req = data?.request;
  const isRequester = Boolean(data?.isRequester);

  if (!req) {
    return (
      <div className="card-surface p-8 text-center">
        <p className="font-bold text-ink">Request not found or access denied.</p>
      </div>
    );
  }

  const pct = Math.min(100, Math.round((req.unitsFulfilled / req.unitsRequired) * 100));
  const isActive = ["open", "partially_fulfilled"].includes(req.status);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <Link
          to="/app/requests"
          className="focus-ring inline-flex items-center gap-1.5 text-sm font-semibold text-ink-muted hover:text-ink"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Requests
        </Link>

        {isRequester && isActive && (
          <div className="flex items-center gap-2">
            <Link
              to={`/app/find-donors?requestId=${req._id}&bloodGroup=${encodeURIComponent(req.bloodGroup)}`}
              className="focus-ring inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border bg-surface-card text-xs font-bold hover:border-crimson-500 transition"
            >
              <Search className="w-3.5 h-3.5 text-crimson-600" />
              Find More Donors
            </Link>
            <button
              type="button"
              disabled={cancelMutation.isPending}
              onClick={() => cancelMutation.mutate()}
              className="focus-ring inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-200 dark:border-red-900 text-xs font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition"
            >
              <XCircle className="w-3.5 h-3.5" />
              Cancel Request
            </button>
          </div>
        )}
      </div>

      {/* Main Summary Card */}
      <div className="card-surface p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <StatusBadge status={req.status} />
              <StatusBadge status={req.urgency} />
              {req.includeCompatible && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-surface-muted text-ink-muted">
                  Compatible groups included
                </span>
              )}
            </div>
            <h1 className="text-2xl font-extrabold text-ink">
              Patient: {req.patientName}
              {req.patientAge ? `, ${req.patientAge} yrs` : ""}
            </h1>
            <p className="text-sm text-ink-muted flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-crimson-500 shrink-0" />
              {req.hospital?.name} — {req.hospital?.address}, {req.hospital?.city}
            </p>
            <p className="text-xs text-ink-muted flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              Required by {format(new Date(req.requiredBy), "PPp")}
            </p>
          </div>

          <BloodGroupBadge bloodGroup={req.bloodGroup} size="lg" />
        </div>

        {req.notes && (
          <div className="p-3.5 rounded-xl bg-surface-muted/60 text-sm text-ink">
            <span className="font-bold">Notes:</span> {req.notes}
          </div>
        )}

        {/* Fulfillment Progress */}
        <div>
          <div className="flex items-center justify-between text-sm font-bold mb-2">
            <span>
              Units Fulfilled: {req.unitsFulfilled} / {req.unitsRequired}
            </span>
            <span className="text-ink-muted flex items-center gap-1.5 text-xs">
              <Users className="w-4 h-4" />
              {req.notifiedCount || 0} eligible donor(s) notified
            </span>
          </div>
          <div className="h-3 rounded-full bg-surface-muted overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-crimson-600 to-emerald-500 transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {/* Escalation Timeline */}
        <div className="pt-4 border-t">
          <p className="text-xs font-bold uppercase tracking-wider text-ink-muted mb-3 flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5 text-crimson-600" />
            Smart Radius Escalation Timeline
          </p>
          <div className="grid grid-cols-3 gap-2">
            {[
              { stage: 1, label: "Stage 1: 5 km", sub: "Immediate" },
              { stage: 2, label: "Stage 2: 15 km", sub: "After 10 mins" },
              { stage: 3, label: "Stage 3: 50 km", sub: "After 30 mins" },
            ].map((s) => {
              const reached = req.escalationStage >= s.stage;
              return (
                <div
                  key={s.stage}
                  className={`p-3 rounded-xl border text-xs ${
                    reached
                      ? "border-crimson-300 dark:border-crimson-800 bg-crimson-50/70 dark:bg-crimson-950/30"
                      : "bg-surface-muted/40 opacity-60"
                  }`}
                >
                  <p className="font-bold text-ink">{s.label}</p>
                  <p className="text-[11px] text-ink-muted">{s.sub}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Accepted Donors (Requester View) */}
      {isRequester && (
        <div className="card-surface p-6 space-y-4">
          <h2 className="text-lg font-extrabold text-ink">Responding Donors</h2>
          {(!req.acceptedDonors || req.acceptedDonors.length === 0) ? (
            <p className="text-sm text-ink-muted">
              No donors have accepted yet. You can also search and directly notify specific donors on the Find Donors page.
            </p>
          ) : (
            <div className="space-y-3">
              {req.acceptedDonors.map((d) => (
                <div
                  key={d.responseId}
                  className="p-4 rounded-2xl border bg-surface-muted/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3">
                    <Avatar src={d.avatar?.url} name={d.name} size="md" />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-ink">{d.name}</span>
                        <BloodGroupBadge bloodGroup={d.bloodGroup} />
                        <StatusBadge status={d.status} />
                      </div>
                      <p className="text-xs text-ink-muted mt-0.5">{d.city}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {d.conversationId && (
                      <Link
                        to={`/app/chats/${d.conversationId}`}
                        className="focus-ring inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border bg-surface-card text-xs font-bold text-ink hover:border-crimson-500 transition"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-crimson-600" />
                        Open Chat
                      </Link>
                    )}
                    {d.status === "accepted" && isActive && (
                      <button
                        type="button"
                        disabled={confirmMutation.isPending}
                        onClick={() => confirmMutation.mutate({ donorId: d.donorId })}
                        className="focus-ring inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-60 transition"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Confirm Donation (1 Unit)
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Donor Response View */}
      {!isRequester && (
        <div className="card-surface p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-ink">Your Response</h2>
            <p className="text-xs text-ink-muted">
              {req.myResponse?.status === "accepted"
                ? "You accepted this emergency request. Coordinate directly in chat."
                : req.myResponse?.status === "donated"
                  ? "Thank you! Your donation for this request has been confirmed."
                  : "Accept to open a private coordination chat with the patient's family."}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {req.myResponse?.conversationId && (
              <Link
                to={`/app/chats/${req.myResponse.conversationId}`}
                className="focus-ring inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-crimson-600 text-white text-xs font-bold hover:bg-crimson-700 transition"
              >
                <MessageSquare className="w-4 h-4" />
                Open Chat
              </Link>
            )}
            {isActive && req.myResponse?.status !== "accepted" && req.myResponse?.status !== "donated" && (
              <button
                type="button"
                disabled={respondMutation.isPending}
                onClick={() => respondMutation.mutate("accept")}
                className="focus-ring px-4 py-2.5 rounded-xl bg-crimson-600 text-white text-xs font-bold hover:bg-crimson-700 transition"
              >
                Accept & Open Chat
              </button>
            )}
            {isActive && req.myResponse?.status === "accepted" && (
              <button
                type="button"
                disabled={respondMutation.isPending}
                onClick={() => respondMutation.mutate("withdraw")}
                className="focus-ring px-4 py-2.5 rounded-xl border text-xs font-bold text-ink-muted hover:text-ink transition"
              >
                Withdraw
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
