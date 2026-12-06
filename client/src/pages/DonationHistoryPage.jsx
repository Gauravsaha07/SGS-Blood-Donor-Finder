import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { Award, Building2, Calendar, Droplets } from "lucide-react";
import { donorApi } from "../api/endpoints";
import { ListSkeleton } from "../components/ui/Skeleton";
import { EmptyState } from "../components/ui/EmptyState";
import { BloodGroupBadge } from "../components/ui/Badge";

export const DonationHistoryPage = () => {
  const { data, isLoading } = useQuery({
    queryKey: ["donor-history"],
    queryFn: donorApi.history,
  });

  const donations = data?.donations || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-ink">Donation History</h1>
        <p className="text-sm text-ink-muted mt-0.5">
          Confirmed life-saving donations recorded on BloodConnect.
        </p>
      </div>

      {isLoading ? (
        <ListSkeleton count={3} />
      ) : donations.length === 0 ? (
        <EmptyState
          icon={Award}
          title="No confirmed donations yet"
          description="Once a requester confirms your donation at the hospital, your record and next eligible recovery date update here automatically."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {donations.map((rec) => (
            <div key={rec._id} className="card-surface p-5 flex items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <Droplets className="w-4 h-4 text-crimson-600" />
                  <span className="font-bold text-ink">
                    {rec.units} unit{rec.units > 1 ? "s" : ""} donated
                  </span>
                </div>
                <p className="text-sm text-ink-muted flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 shrink-0" />
                  {rec.hospitalName}, {rec.city}
                </p>
                <p className="text-xs text-ink-muted flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 shrink-0" />
                  {format(new Date(rec.donatedAt), "PPP")}
                </p>
              </div>
              <BloodGroupBadge bloodGroup={rec.bloodGroup} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
