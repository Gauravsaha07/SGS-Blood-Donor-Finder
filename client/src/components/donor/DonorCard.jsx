import { BellRing, CheckCircle2, Clock, MapPin, ShieldAlert, Sparkles } from "lucide-react";
import { Avatar } from "../ui/Avatar";
import { BloodGroupBadge } from "../ui/Badge";

export const DonorCard = ({
  donor,
  rank,
  aiReason,
  aiLoading = false,
  inactive = false,
  onNotify,
  notifying = false,
  alreadyNotified = false,
}) => {
  return (
    <div
      className={`card-surface p-5 transition-all ${
        inactive
          ? "opacity-70 bg-surface-muted/40"
          : rank
            ? "border-crimson-200 dark:border-crimson-900/60 hover:shadow-glow"
            : "hover:border-crimson-300 dark:hover:border-crimson-800"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Avatar src={donor.avatar?.url} name={donor.name} size="md" />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              {rank && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-crimson-600 text-white text-xs font-extrabold">
                  #{rank}
                </span>
              )}
              <h3 className="font-bold text-ink truncate">{donor.name}</h3>
            </div>
            <p className="text-xs text-ink-muted flex items-center gap-1 mt-0.5 truncate">
              <MapPin className="w-3.5 h-3.5 text-crimson-500 shrink-0" />
              {donor.localityLabel || donor.city}
            </p>
          </div>
        </div>
        <BloodGroupBadge bloodGroup={donor.bloodGroup} />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-muted font-semibold text-ink">
          ~{donor.distanceKm} km away
          {donor.etaMinutes ? ` • ~${donor.etaMinutes} min` : ""}
        </span>

        {donor.isAvailable && donor.isEligible ? (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Available & Eligible
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-200/80 text-slate-700 dark:bg-slate-800 dark:text-slate-300 font-semibold">
            <ShieldAlert className="w-3.5 h-3.5" />
            {donor.ineligibilityReason || "Unavailable"}
          </span>
        )}

        {donor.exactMatch ? (
          <span className="px-2.5 py-1 rounded-lg bg-crimson-50 text-crimson-700 dark:bg-crimson-950/50 dark:text-crimson-300 font-semibold">
            Exact Match
          </span>
        ) : (
          <span className="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300 font-semibold">
            Compatible
          </span>
        )}

        {donor.totalDonations > 0 && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-muted text-ink-muted font-medium">
            <Clock className="w-3.5 h-3.5" />
            {donor.totalDonations} donation{donor.totalDonations > 1 ? "s" : ""}
          </span>
        )}
      </div>

      {rank && (
        <div className="mt-3.5 p-3 rounded-xl bg-crimson-50/70 dark:bg-crimson-950/30 border border-crimson-100 dark:border-crimson-900/40">
          {aiLoading ? (
            <div className="space-y-1.5 animate-pulse">
              <div className="h-3 w-1/3 rounded bg-crimson-200 dark:bg-crimson-900" />
              <div className="h-3 w-full rounded bg-crimson-100 dark:bg-crimson-900/60" />
            </div>
          ) : (
            <p className="text-xs text-ink leading-relaxed flex items-start gap-2">
              <Sparkles className="w-4 h-4 text-crimson-600 shrink-0 mt-0.5" />
              <span>{aiReason}</span>
            </p>
          )}
        </div>
      )}

      {!inactive && onNotify && (
        <div className="mt-4 pt-3 border-t flex items-center justify-between gap-3">
          <span className="text-[11px] text-ink-muted">
            Contact shared in chat only after donor accepts
          </span>
          <button
            type="button"
            disabled={notifying || alreadyNotified}
            onClick={() => onNotify(donor)}
            className="focus-ring inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-crimson-600 text-white hover:bg-crimson-700 disabled:opacity-50 transition shrink-0"
          >
            <BellRing className="w-3.5 h-3.5" />
            {alreadyNotified ? "Notified" : notifying ? "Sending..." : "Notify this donor"}
          </button>
        </div>
      )}
    </div>
  );
};
