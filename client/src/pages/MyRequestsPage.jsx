import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { ArrowRight, Building2, Droplets, PlusCircle, Users } from "lucide-react";
import { requestsApi } from "../api/endpoints";
import { ListSkeleton } from "../components/ui/Skeleton";
import { EmptyState } from "../components/ui/EmptyState";
import { BloodGroupBadge, StatusBadge } from "../components/ui/Badge";

export const MyRequestsPage = () => {
  const { data, isLoading } = useQuery({
    queryKey: ["my-requests"],
    queryFn: requestsApi.mine,
  });

  const requests = data?.requests || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-ink">My Blood Requests</h1>
          <p className="text-sm text-ink-muted mt-0.5">
            Track donor alerts, accepted volunteers, and confirmed units in real time.
          </p>
        </div>

        <Link
          to="/app/requests/new"
          className="focus-ring inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-crimson-600 text-white font-bold text-sm shadow-glow hover:bg-crimson-700 transition"
        >
          <PlusCircle className="w-4 h-4" />
          New Blood Request
        </Link>
      </div>

      {isLoading ? (
        <ListSkeleton count={3} />
      ) : requests.length === 0 ? (
        <EmptyState
          icon={Droplets}
          title="No blood requests yet"
          description="Need blood for a patient or family member? Create an emergency request to alert verified compatible donors nearby."
          action={
            <Link
              to="/app/requests/new"
              className="focus-ring px-5 py-2.5 rounded-xl bg-crimson-600 text-white font-bold text-sm hover:bg-crimson-700 transition"
            >
              Create Blood Request
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {requests.map((req) => {
            const pct = Math.min(100, Math.round((req.unitsFulfilled / req.unitsRequired) * 100));
            return (
              <Link
                key={req._id}
                to={`/app/requests/${req._id}`}
                className="focus-ring card-surface p-5 hover:border-crimson-400 transition block group"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <StatusBadge status={req.status} />
                      <StatusBadge status={req.urgency} />
                    </div>
                    <h2 className="text-lg font-extrabold text-ink group-hover:text-crimson-600 transition">
                      {req.patientName}
                    </h2>
                    <p className="text-xs text-ink-muted flex items-center gap-1 mt-0.5">
                      <Building2 className="w-3.5 h-3.5" />
                      {req.hospital?.name}, {req.hospital?.city}
                    </p>
                  </div>
                  <BloodGroupBadge bloodGroup={req.bloodGroup} size="lg" />
                </div>

                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                    <span className="text-ink">
                      Units fulfilled: {req.unitsFulfilled} / {req.unitsRequired}
                    </span>
                    <span className="text-ink-muted">Stage {req.escalationStage} / 3</span>
                  </div>
                  <div className="h-2 rounded-full bg-surface-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-crimson-600 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t flex items-center justify-between text-xs text-ink-muted">
                  <span className="flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" />
                    {req.notifiedCount || 0} notified • {(req.acceptedDonors || []).length} accepted
                  </span>
                  <span className="font-bold text-crimson-600 inline-flex items-center gap-1">
                    {formatDistanceToNow(new Date(req.createdAt), { addSuffix: true })}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
};
