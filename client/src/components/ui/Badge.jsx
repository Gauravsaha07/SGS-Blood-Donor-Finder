const STATUS_STYLES = {
  open: "bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300",
  partially_fulfilled: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
  fulfilled: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  cancelled: "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  expired: "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400",
  critical: "bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300",
  within_24h: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
  planned: "bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300",
  accepted: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  donated: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  declined: "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400",
  pending: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
  closed: "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400",
};

const LABEL_MAP = {
  open: "Open",
  partially_fulfilled: "Partially Fulfilled",
  fulfilled: "Fulfilled",
  cancelled: "Cancelled",
  expired: "Expired",
  critical: "Critical",
  within_24h: "Within 24h",
  planned: "Planned",
  accepted: "Accepted",
  donated: "Donated",
  declined: "Declined",
  withdrawn: "Withdrawn",
  pending: "Pending",
  closed: "Closed",
};

export const StatusBadge = ({ status, className = "" }) => (
  <span
    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
      STATUS_STYLES[status] || "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
    } ${className}`}
  >
    {LABEL_MAP[status] || status}
  </span>
);

export const BloodGroupBadge = ({ bloodGroup, size = "md" }) => (
  <span
    className={`inline-flex items-center justify-center font-extrabold rounded-xl bg-crimson-600 text-white shadow-sm ${
      size === "lg" ? "w-12 h-12 text-base" : "px-2.5 py-1 text-xs"
    }`}
  >
    {bloodGroup}
  </span>
);
