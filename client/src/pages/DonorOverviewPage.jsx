import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  Activity,
  AlertCircle,
  BellRing,
  CalendarClock,
  CheckCircle2,
  Droplets,
  Heart,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { donorApi } from "../api/endpoints";
import { getApiErrorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { MEDICAL_DISCLAIMER } from "../constants/bloodRules";
import { CardSkeleton } from "../components/ui/Skeleton";
import { StatusBadge, BloodGroupBadge } from "../components/ui/Badge";

export const DonorOverviewPage = () => {
  const { user, setUser } = useAuth();
  const queryClient = useQueryClient();

  const { data: stats, isLoading } = useQuery({
    queryKey: ["donor-stats"],
    queryFn: donorApi.stats,
  });

  const toggleMutation = useMutation({
    mutationFn: (nextVal) => donorApi.toggleAvailability(nextVal),
    onSuccess: (data) => {
      setUser(data.user);
      queryClient.invalidateQueries({ queryKey: ["donor-stats"] });
      toast.success(
        data.user.donorProfile.isAvailable
          ? "Availability is ON — you will receive nearby alerts."
          : "Availability turned OFF."
      );
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, "Unable to update availability."));
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <CardSkeleton />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      </div>
    );
  }

  const eligibility = stats?.eligibility || user?.eligibility;
  const isAvailable = Boolean(stats?.isAvailable ?? user?.donorProfile?.isAvailable);
  const canToggleOn = Boolean(eligibility?.isEligible);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-ink break-words">
            Welcome, {user?.name}
          </h1>
          <p className="text-sm text-ink-muted mt-0.5">
            Manage your emergency availability and donation eligibility.
          </p>
        </div>
        <BloodGroupBadge bloodGroup={user?.donorProfile?.bloodGroup} size="lg" />
      </div>

      {/* Big Availability Card */}
      <div
        className={`card-surface p-6 transition-all border-2 ${
          isAvailable
            ? "border-emerald-500/60 bg-gradient-to-br from-emerald-50/70 to-white dark:from-emerald-950/25 dark:to-surface-card"
            : "border-slate-200 dark:border-slate-800"
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  isAvailable ? "bg-emerald-500 animate-pulse" : "bg-slate-400"
                }`}
              />
              <span className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                Emergency Donor Availability
              </span>
            </div>
            <h2 className="text-xl font-extrabold text-ink">
              {isAvailable
                ? "You are visible to nearby emergencies"
                : "You are currently paused from alerts"}
            </h2>
            <p className="text-sm text-ink-muted max-w-xl">
              {isAvailable
                ? "Turning this ON means hospitals & families nearby can alert you when your blood group is urgently needed."
                : "Turn availability ON when you are ready to donate. You will only receive alerts matching your blood group & eligibility."}
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={isAvailable}
            disabled={toggleMutation.isPending || (!isAvailable && !canToggleOn)}
            onClick={() => toggleMutation.mutate(!isAvailable)}
            className={`focus-ring shrink-0 px-6 py-3.5 rounded-2xl font-extrabold text-sm transition flex items-center gap-3 ${
              isAvailable
                ? "bg-emerald-600 text-white hover:bg-emerald-700 shadow-lg shadow-emerald-600/20"
                : canToggleOn
                  ? "bg-crimson-600 text-white hover:bg-crimson-700 shadow-glow"
                  : "bg-slate-200 text-slate-500 dark:bg-slate-800 dark:text-slate-400 cursor-not-allowed"
            }`}
          >
            <span className="w-3 h-3 rounded-full bg-white" />
            {toggleMutation.isPending
              ? "Updating..."
              : isAvailable
                ? "Availability: ON (Turn Off)"
                : "Turn Availability ON"}
          </button>
        </div>

        {!canToggleOn && (
          <div className="mt-4 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
            <div>
              <p className="font-bold">{eligibility?.reasons?.[0] || "Currently ineligible to donate."}</p>
              {eligibility?.nextEligibleDate && (
                <p className="mt-0.5">
                  Next eligible date:{" "}
                  <strong>{format(new Date(eligibility.nextEligibleDate), "PPP")}</strong> (
                  {eligibility.daysRemaining} day(s) remaining).
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* KPIs & Eligibility */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card-surface p-5">
          <div className="flex items-center justify-between text-ink-muted mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Eligibility Status</span>
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
          </div>
          {eligibility?.isEligible ? (
            <>
              <p className="text-xl font-extrabold text-emerald-600 flex items-center gap-1.5">
                <CheckCircle2 className="w-5 h-5" />
                Eligible Now
              </p>
              <p className="text-xs text-ink-muted mt-1">
                Age ({eligibility.age}y) & weight ({user?.donorProfile?.weightKg} kg) verified.
              </p>
            </>
          ) : (
            <>
              <p className="text-xl font-extrabold text-amber-600">
                {eligibility?.daysRemaining || 0} Days Left
              </p>
              <p className="text-xs text-ink-muted mt-1">
                {eligibility?.nextEligibleDate
                  ? `Eligible on ${format(new Date(eligibility.nextEligibleDate), "PP")}`
                  : eligibility?.reasons?.[0]}
              </p>
            </>
          )}
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center justify-between text-ink-muted mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Total Donations</span>
            <Heart className="w-5 h-5 text-crimson-600" />
          </div>
          <p className="text-3xl font-extrabold text-ink">{stats?.totalDonations || 0}</p>
          <Link
            to="/app/history"
            className="text-xs font-semibold text-crimson-600 hover:underline mt-1 inline-block"
          >
            View donation history →
          </Link>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center justify-between text-ink-muted mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Pending Alerts</span>
            <BellRing className="w-5 h-5 text-crimson-600" />
          </div>
          <p className="text-3xl font-extrabold text-ink">{stats?.pendingNearbyCount || 0}</p>
          <Link
            to="/app/notifications"
            className="text-xs font-semibold text-crimson-600 hover:underline mt-1 inline-block"
          >
            Open nearby requests →
          </Link>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="card-surface p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-ink flex items-center gap-2">
            <Activity className="w-4 h-4 text-crimson-600" />
            Recent Emergency Activity
          </h3>
          <Link to="/app/notifications" className="text-xs font-bold text-crimson-600 hover:underline">
            View all alerts
          </Link>
        </div>

        {(!stats?.recentResponses || stats.recentResponses.length === 0) ? (
          <p className="text-sm text-ink-muted py-4">
            No responses recorded yet. Keep your availability ON to help patients nearby.
          </p>
        ) : (
          <div className="divide-y">
            {stats.recentResponses.map((resp) => (
              <div key={resp._id} className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-crimson-50 dark:bg-crimson-950/40 text-crimson-600 flex items-center justify-center shrink-0">
                    <Droplets className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-ink truncate">
                      {resp.request?.patientName || "Blood Request"} ({resp.request?.bloodGroup || "—"})
                    </p>
                    <p className="text-xs text-ink-muted truncate">
                      {resp.request?.hospital?.name}, {resp.request?.hospital?.city} •{" "}
                      {format(new Date(resp.respondedAt), "PP")}
                    </p>
                  </div>
                </div>
                <StatusBadge status={resp.status} />
              </div>
            ))}
          </div>
        )}

        <p className="mt-4 pt-3 border-t text-[11px] text-ink-muted flex items-center gap-1.5">
          <CalendarClock className="w-3.5 h-3.5 shrink-0" />
          {MEDICAL_DISCLAIMER}
        </p>
      </div>
    </div>
  );
};
