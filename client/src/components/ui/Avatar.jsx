const SIZE_CLASSES = {
  xs: "w-7 h-7 text-xs",
  sm: "w-9 h-9 text-xs",
  md: "w-11 h-11 text-sm",
  lg: "w-14 h-14 text-base",
  xl: "w-20 h-20 text-xl",
};

const getInitials = (name = "?") => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

export const Avatar = ({ src, name = "User", size = "md", online = false, className = "" }) => {
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      {src ? (
        <img
          src={src}
          alt={name}
          className={`${sizeClass} rounded-full object-cover ring-2 ring-white dark:ring-slate-800 bg-slate-200 dark:bg-slate-700`}
        />
      ) : (
        <div
          aria-label={name}
          className={`${sizeClass} rounded-full bg-gradient-to-br from-crimson-500 to-crimson-700 text-white font-bold flex items-center justify-center ring-2 ring-white dark:ring-slate-800 select-none`}
        >
          {getInitials(name)}
        </div>
      )}
      {online && (
        <span
          title="Online"
          className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900"
        />
      )}
    </div>
  );
};
