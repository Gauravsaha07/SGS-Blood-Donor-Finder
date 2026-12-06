export const EmptyState = ({ icon: Icon, title, description, action }) => (
  <div className="card-surface p-8 sm:p-12 text-center flex flex-col items-center justify-center max-w-lg mx-auto">
    {Icon && (
      <div className="w-14 h-14 rounded-2xl bg-crimson-50 dark:bg-crimson-950/40 text-crimson-600 flex items-center justify-center mb-4">
        <Icon className="w-7 h-7" />
      </div>
    )}
    <h3 className="text-lg font-bold text-ink mb-1.5">{title}</h3>
    {description && <p className="text-sm text-ink-muted max-w-sm mb-5">{description}</p>}
    {action}
  </div>
);
