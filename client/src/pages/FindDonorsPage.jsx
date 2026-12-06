import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { AlertCircle, Search, Sparkles, Users } from "lucide-react";
import { toast } from "sonner";
import { donorsSearchApi, requestsApi } from "../api/endpoints";
import { getApiErrorMessage } from "../api/client";
import { DEFAULT_CITY_COORDS } from "../constants/bloodRules";
import { useAuth } from "../context/AuthContext";
import { BloodGroupChips } from "../components/ui/BloodGroupChips";
import { LocationPicker } from "../components/map/LocationPicker";
import { DonorAreaMap } from "../components/map/DonorAreaMap";
import { DonorCard } from "../components/donor/DonorCard";
import { ListSkeleton } from "../components/ui/Skeleton";
import { EmptyState } from "../components/ui/EmptyState";

export const FindDonorsPage = () => {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();

  const { data: myReqData } = useQuery({
    queryKey: ["my-requests"],
    queryFn: requestsApi.mine,
  });

  const activeRequests = useMemo(
    () =>
      (myReqData?.requests || []).filter((r) =>
        ["open", "partially_fulfilled"].includes(r.status)
      ),
    [myReqData]
  );

  const [selectedRequestId, setSelectedRequestId] = useState(
    searchParams.get("requestId") || ""
  );

  const cityKey = Object.keys(DEFAULT_CITY_COORDS).find(
    (c) => c.toLowerCase() === (user?.city || "").toLowerCase()
  );
  const defaultLoc = cityKey ? DEFAULT_CITY_COORDS[cityKey] : DEFAULT_CITY_COORDS.Indore;

  const [bloodGroup, setBloodGroup] = useState(searchParams.get("bloodGroup") || "O+");
  const [includeCompatible, setIncludeCompatible] = useState(true);
  const [coords, setCoords] = useState(defaultLoc);
  const [notifiedIds, setNotifiedIds] = useState(() => new Set());
  const [notifyingId, setNotifyingId] = useState(null);

  useEffect(() => {
    if (!selectedRequestId && activeRequests.length > 0) {
      const first = activeRequests[0];
      setSelectedRequestId(first._id);
      if (!searchParams.get("bloodGroup")) {
        setBloodGroup(first.bloodGroup);
      }
      if (first.hospital?.location?.coordinates?.length === 2) {
        setCoords({
          lng: first.hospital.location.coordinates[0],
          lat: first.hospital.location.coordinates[1],
        });
      }
    }
  }, [activeRequests, selectedRequestId, searchParams]);

  const activeRequestObj = activeRequests.find((r) => r._id === selectedRequestId) || null;

  const { data: searchData, isFetching: searching, refetch } = useQuery({
    queryKey: ["donor-search", bloodGroup, includeCompatible, coords.lat, coords.lng],
    queryFn: () =>
      donorsSearchApi.search({
        lat: coords.lat,
        lng: coords.lng,
        bloodGroup,
        includeCompatible,
      }),
  });

  const top3 = searchData?.recommendedTop3 || [];
  const otherAvailable = searchData?.otherAvailableDonors || [];
  const inactiveDonors = searchData?.inactiveDonors || [];

  const { data: insightsData, isFetching: loadingInsights } = useQuery({
    queryKey: [
      "donor-ai-insights",
      bloodGroup,
      top3.map((d) => `${d.id}:${d.distanceKm}`).join(","),
    ],
    queryFn: () =>
      donorsSearchApi.aiInsights({
        requestedBloodGroup: bloodGroup,
        candidates: top3.map((d) => ({
          id: d.id,
          bloodGroup: d.bloodGroup,
          exactMatch: d.exactMatch,
          distanceKm: d.distanceKm,
          etaMinutes: d.etaMinutes,
          isEligible: d.isEligible,
          isAvailable: d.isAvailable,
          daysSinceLastDonation: d.daysSinceLastDonation,
          totalDonations: d.totalDonations,
          responsivenessRate: d.responsivenessRate,
        })),
      }),
    enabled: top3.length > 0,
    staleTime: 4 * 60 * 1000,
  });

  const insightById = useMemo(() => {
    const map = new Map();
    for (const item of insightsData?.insights || []) {
      map.set(item.id, item.reason);
    }
    return map;
  }, [insightsData]);

  const notifyMutation = useMutation({
    mutationFn: ({ requestId, donorId }) => requestsApi.notifyDonor(requestId, donorId),
    onSuccess: (res, vars) => {
      setNotifiedIds((prev) => new Set(prev).add(vars.donorId));
      toast.success(res.message || "Notification sent to donor.");
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, "Unable to notify donor."));
    },
    onSettled: () => setNotifyingId(null),
  });

  const handleNotifyDonor = (donor) => {
    if (!selectedRequestId) {
      toast.error("Please create an active blood request first before notifying donors.");
      return;
    }
    setNotifyingId(donor.id);
    notifyMutation.mutate({ requestId: selectedRequestId, donorId: donor.id });
  };

  const isAlreadyNotified = (donorId) => {
    if (notifiedIds.has(donorId)) return true;
    return (activeRequestObj?.notifiedDonors || []).map(String).includes(String(donorId));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-ink">Find Nearest Donors</h1>
        <p className="text-sm text-ink-muted mt-0.5">
          Ranked deterministically by distance, compatibility, eligibility, and responsiveness with AI insights.
        </p>
      </div>

      {/* Active request selector or prompt */}
      {activeRequests.length > 0 ? (
        <div className="card-surface p-4 flex flex-wrap items-center justify-between gap-3 bg-crimson-50/40 dark:bg-crimson-950/20">
          <div className="text-sm">
            <span className="font-bold text-ink">Notifying for active request:</span>{" "}
            <select
              value={selectedRequestId}
              onChange={(e) => {
                const req = activeRequests.find((r) => r._id === e.target.value);
                setSelectedRequestId(e.target.value);
                if (req) {
                  setBloodGroup(req.bloodGroup);
                  if (req.hospital?.location?.coordinates?.length === 2) {
                    setCoords({
                      lng: req.hospital.location.coordinates[0],
                      lat: req.hospital.location.coordinates[1],
                    });
                  }
                }
              }}
              className="focus-ring ml-1 px-3 py-1.5 rounded-xl border bg-surface-card text-xs font-bold text-ink"
            >
              {activeRequests.map((r) => (
                <option key={r._id} value={r._id}>
                  {r.patientName} ({r.bloodGroup}) — {r.hospital?.name}
                </option>
              ))}
            </select>
          </div>
          <Link
            to={`/app/requests/${selectedRequestId}`}
            className="text-xs font-bold text-crimson-600 hover:underline"
          >
            View request tracker →
          </Link>
        </div>
      ) : (
        <div className="card-surface p-4 flex flex-wrap items-center justify-between gap-3 border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30">
          <div className="flex items-center gap-2.5 text-xs text-amber-900 dark:text-amber-200">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
            <span>
              You don&apos;t have an active blood request yet. Create one to notify donors directly.
            </span>
          </div>
          <Link
            to="/app/requests/new"
            className="px-3.5 py-2 rounded-xl bg-crimson-600 text-white text-xs font-bold hover:bg-crimson-700 transition"
          >
            + Create Blood Request
          </Link>
        </div>
      )}

      {/* Search Controls */}
      <div className="card-surface p-5 sm:p-6 space-y-5">
        <BloodGroupChips
          label="Blood Group Needed"
          value={bloodGroup}
          onChange={setBloodGroup}
        />

        <div className="flex flex-wrap items-center justify-between gap-4">
          <label className="inline-flex items-center gap-2.5 text-sm font-semibold text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={includeCompatible}
              onChange={(e) => setIncludeCompatible(e.target.checked)}
              className="rounded border-slate-300 text-crimson-600 focus:ring-crimson-500"
            />
            Include medically compatible blood groups
          </label>

          <button
            type="button"
            onClick={() => refetch()}
            disabled={searching}
            className="focus-ring inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-crimson-600 text-white text-xs font-bold hover:bg-crimson-700 transition"
          >
            <Search className="w-3.5 h-3.5" />
            {searching ? "Searching..." : "Refresh Search"}
          </button>
        </div>

        <LocationPicker
          label="Search Location (Hospital or Current Position)"
          lat={coords.lat}
          lng={coords.lng}
          onChange={setCoords}
          heightClass="h-56"
        />
      </div>

      {/* Privacy-preserving Area Map */}
      {!searching && (top3.length > 0 || otherAvailable.length > 0) && (
        <div className="card-surface p-5">
          <DonorAreaMap center={coords} donors={[...top3, ...otherAvailable]} />
        </div>
      )}

      {searching ? (
        <ListSkeleton count={3} />
      ) : top3.length === 0 && otherAvailable.length === 0 && inactiveDonors.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No matching donors found"
          description="Try enabling compatible blood groups or searching a different city."
        />
      ) : (
        <div className="space-y-8">
          {/* Section 1: AI Recommended — Top 3 */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold text-ink flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-crimson-600" />
                AI Recommended — Top 3
              </h2>
              {insightsData?.source && (
                <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-surface-muted text-ink-muted">
                  {insightsData.source === "gemini"
                    ? "Gemini AI Insights"
                    : "Deterministic Summary"}
                </span>
              )}
            </div>

            {insightsData?.summary && (
              <div className="p-4 rounded-2xl border border-crimson-200 dark:border-crimson-900/60 bg-crimson-50/50 dark:bg-crimson-950/20 text-sm text-ink">
                <span className="font-bold text-crimson-700 dark:text-crimson-300">
                  Match Summary:
                </span>{" "}
                {insightsData.summary}
              </div>
            )}

            {top3.length === 0 ? (
              <p className="text-sm text-ink-muted">
                No currently available & eligible donors found for this blood group.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {top3.map((donor) => (
                  <DonorCard
                    key={donor.id}
                    donor={donor}
                    rank={donor.rank}
                    aiLoading={loadingInsights}
                    aiReason={
                      insightById.get(donor.id) ||
                      `Ranked #${donor.rank} based on ${donor.distanceKm} km distance and ${donor.exactMatch ? "exact" : "compatible"} match.`
                    }
                    onNotify={handleNotifyDonor}
                    notifying={notifyingId === donor.id}
                    alreadyNotified={isAlreadyNotified(donor.id)}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Section 2: Other available donors */}
          {otherAvailable.length > 0 && (
            <section className="space-y-4">
              <h2 className="text-lg font-extrabold text-ink">
                Other available donors ({otherAvailable.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {otherAvailable.map((donor) => (
                  <DonorCard
                    key={donor.id}
                    donor={donor}
                    onNotify={handleNotifyDonor}
                    notifying={notifyingId === donor.id}
                    alreadyNotified={isAlreadyNotified(donor.id)}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Section 3: Currently unavailable / inactive donors */}
          {inactiveDonors.length > 0 && (
            <section className="space-y-4">
              <h2 className="text-lg font-extrabold text-ink-muted">
                Currently unavailable / inactive donors ({inactiveDonors.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {inactiveDonors.map((donor) => (
                  <DonorCard key={donor.id} donor={donor} inactive />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
