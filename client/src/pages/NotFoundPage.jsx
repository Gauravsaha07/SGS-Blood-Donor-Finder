import { Link } from "react-router-dom";
import { ArrowLeft, Droplets } from "lucide-react";

export const NotFoundPage = () => (
  <div className="min-h-screen bg-surface flex items-center justify-center p-6">
    <div className="card-surface max-w-md w-full p-8 text-center">
      <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-crimson-50 dark:bg-crimson-950/40 text-crimson-600 flex items-center justify-center">
        <Droplets className="w-7 h-7" />
      </div>
      <p className="text-xs font-extrabold uppercase tracking-widest text-crimson-600">404</p>
      <h1 className="text-2xl font-extrabold text-ink mt-1">Page not found</h1>
      <p className="text-sm text-ink-muted mt-2 mb-6">
        The page you&apos;re looking for doesn&apos;t exist or has moved.
      </p>
      <Link
        to="/"
        className="focus-ring inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-crimson-600 text-white font-bold text-sm hover:bg-crimson-700 transition"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Home
      </Link>
    </div>
  </div>
);
