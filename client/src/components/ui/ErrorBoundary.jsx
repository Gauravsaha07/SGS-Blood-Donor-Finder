import React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, errorMessage: error?.message || "Unexpected rendering error" };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-surface">
          <div className="card-surface max-w-md w-full p-8 text-center">
            <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-red-100 dark:bg-red-950/60 text-red-600 flex items-center justify-center">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <h1 className="text-xl font-bold text-ink mb-2">Something went wrong</h1>
            <p className="text-sm text-ink-muted mb-6">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.assign("/")}
              className="focus-ring inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-crimson-600 text-white font-semibold hover:bg-crimson-700 transition"
            >
              <RotateCcw className="w-4 h-4" />
              Reload BloodConnect
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
