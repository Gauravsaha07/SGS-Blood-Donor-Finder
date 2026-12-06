import { BLOOD_GROUPS } from "../../constants/bloodRules";

export const BloodGroupChips = ({ value, onChange, error, label = "Blood Group", compact = false }) => {
  return (
    <div>
      {label && (
        <label className="block text-sm font-semibold text-ink mb-2">
          {label}
        </label>
      )}
      <div
        role="radiogroup"
        aria-label={label || "Blood Group"}
        className={`grid ${compact ? "grid-cols-4 gap-2" : "grid-cols-4 sm:grid-cols-8 gap-2"}`}
      >
        {BLOOD_GROUPS.map((group) => {
          const selected = value === group;
          return (
            <button
              key={group}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(group)}
              className={`focus-ring py-2.5 px-3 rounded-xl font-bold text-sm transition-all border ${
                selected
                  ? "bg-crimson-600 text-white border-crimson-600 shadow-glow scale-[1.02]"
                  : "bg-surface-card text-ink hover:border-crimson-400 hover:bg-crimson-50/60 dark:hover:bg-crimson-950/30"
              }`}
            >
              {group}
            </button>
          );
        })}
      </div>
      {error && <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
};
