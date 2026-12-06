export const Logo = ({ size = "md", showText = true }) => {
  const iconSize = size === "sm" ? "w-8 h-8" : "w-9 h-9";
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`${iconSize} rounded-xl bg-gradient-to-br from-crimson-500 to-crimson-700 text-white flex items-center justify-center shadow-glow`}
      >
        <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
          <path
            d="M12 2.5C12 2.5 5.5 10.1 5.5 14.8C5.5 18.5 8.4 21.5 12 21.5C15.6 21.5 18.5 18.5 18.5 14.8C18.5 10.1 12 2.5 12 2.5Z"
            fill="currentColor"
          />
          <path
            d="M9.5 15.2C9.5 16.8 10.6 18 12.2 18"
            stroke="#fecdd3"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </div>
      {showText && (
        <span className="font-extrabold tracking-tight text-lg text-ink">
          Blood<span className="text-crimson-600">Connect</span>
        </span>
      )}
    </div>
  );
};
