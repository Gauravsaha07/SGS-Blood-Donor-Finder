import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { CardSkeleton } from "../components/ui/Skeleton";

export const ProtectedRoute = ({ requireVerified = true, requireDonor = false }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-surface p-8 flex items-center justify-center">
        <div className="w-full max-w-md">
          <CardSkeleton />
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (requireVerified && !user.phoneVerified) {
    return <Navigate to="/verify-phone" replace />;
  }

  if (!requireVerified && user.phoneVerified) {
    return <Navigate to={user.role === "donor" ? "/app/overview" : "/app/requests"} replace />;
  }

  if (requireDonor && user.role !== "donor") {
    return <Navigate to="/app/requests" replace />;
  }

  return <Outlet />;
};

export const GuestOnlyRoute = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-surface p-8 flex items-center justify-center">
        <div className="w-full max-w-md">
          <CardSkeleton />
        </div>
      </div>
    );
  }

  if (user) {
    if (!user.phoneVerified) return <Navigate to="/verify-phone" replace />;
    return <Navigate to={user.role === "donor" ? "/app/overview" : "/app/requests"} replace />;
  }

  return <Outlet />;
};
