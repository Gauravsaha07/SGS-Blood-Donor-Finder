import User from "../models/User.js";
import { BLOOD_COMPATIBILITY } from "../constants/bloodRules.js";
import { evaluateDonorEligibility, sanitizeDonorForPublicSearch } from "../utils/eligibility.js";
import { haversineDistanceKm, roundDistanceKm } from "../utils/geo.js";
import { getDistanceEstimates } from "./mapsService.js";

const computeDeterministicScore = ({
  distanceKm,
  exactMatch,
  totalDonations,
  responsesCount,
  acceptedCount,
  lastSeenAt,
  availabilityConfirmedAt,
}) => {
  // 1. Distance score (max 45 pts): exponential decay so 1 km ~43 pts, 10 km ~26 pts, 40 km ~5 pts
  const distanceScore = 45 * Math.exp(-Math.max(0, distanceKm) / 18);

  // 2. Blood group match (max 25 pts): exact match beats compatible match
  const matchScore = exactMatch ? 25 : 13;

  // 3. Responsiveness & donation track record (max 15 pts)
  const acceptanceRate = responsesCount > 0 ? acceptedCount / responsesCount : 0.75;
  const donationBonus = Math.min(5, totalDonations * 1.2);
  const responsivenessScore = acceptanceRate * 10 + donationBonus;

  // 4. Recent activity & confirmation recency (max 15 pts)
  const refTime = availabilityConfirmedAt || lastSeenAt || new Date(0);
  const hoursAgo = Math.max(0, (Date.now() - new Date(refTime).getTime()) / (1000 * 60 * 60));
  const recencyScore = 15 * Math.exp(-hoursAgo / 168); // 7-day half-decay

  return Math.round((distanceScore + matchScore + responsivenessScore + recencyScore) * 10) / 10;
};

export const searchAndRankDonors = async ({
  lat,
  lng,
  bloodGroup,
  includeCompatible = true,
  excludeUserId,
}) => {
  const allowedGroups = includeCompatible
    ? BLOOD_COMPATIBILITY[bloodGroup] || [bloodGroup]
    : [bloodGroup];

  const query = {
    role: "donor",
    isActive: true,
    phoneVerified: true,
    "donorProfile.bloodGroup": { $in: allowedGroups },
  };

  if (excludeUserId) {
    query._id = { $ne: excludeUserId };
  }

  const donors = await User.find(query).select(
    "name city avatar lastSeenAt donorProfile"
  );

  const activeEligibleCandidates = [];
  const inactiveDonors = [];

  for (const donor of donors) {
    const coords = donor.donorProfile?.location?.coordinates;
    if (!coords || coords.length !== 2) continue;

    const [dLng, dLat] = coords;
    const straightKm = haversineDistanceKm(lat, lng, dLat, dLng);
    const eligibility = evaluateDonorEligibility(donor.donorProfile);
    const exactMatch = donor.donorProfile.bloodGroup === bloodGroup;

    const candidateMeta = {
      donor,
      lat: dLat,
      lng: dLng,
      straightKm,
      eligibility,
      exactMatch,
    };

    if (donor.donorProfile.isAvailable && eligibility.isEligible) {
      activeEligibleCandidates.push(candidateMeta);
    } else {
      inactiveDonors.push(candidateMeta);
    }
  }

  // Sort active candidates by straight-line distance first so we enrich the closest 20 with Distance Matrix
  activeEligibleCandidates.sort((a, b) => a.straightKm - b.straightKm);
  const topForMatrix = activeEligibleCandidates.slice(0, 20);
  const matrixResults = await getDistanceEstimates(
    lat,
    lng,
    topForMatrix.map((c) => ({
      id: String(c.donor._id),
      lat: c.lat,
      lng: c.lng,
    }))
  );

  const matrixMap = new Map(matrixResults.map((m) => [m.id, m]));

  const scoredActive = activeEligibleCandidates.map((c) => {
    const id = String(c.donor._id);
    const distInfo = matrixMap.get(id) || {
      distanceKm: roundDistanceKm(c.straightKm),
      etaMinutes: Math.max(3, Math.round((c.straightKm / 26) * 60)),
      source: "haversine",
    };

    const score = computeDeterministicScore({
      distanceKm: distInfo.distanceKm,
      exactMatch: c.exactMatch,
      totalDonations: c.donor.donorProfile.totalDonations || 0,
      responsesCount: c.donor.donorProfile.responsesCount || 0,
      acceptedCount: c.donor.donorProfile.acceptedCount || 0,
      lastSeenAt: c.donor.lastSeenAt,
      availabilityConfirmedAt: c.donor.donorProfile.availabilityConfirmedAt,
    });

    const responsesCount = c.donor.donorProfile.responsesCount || 0;
    const acceptedCount = c.donor.donorProfile.acceptedCount || 0;
    const responsivenessRate =
      responsesCount > 0 ? Math.round((acceptedCount / responsesCount) * 100) : null;

    const daysSinceLastDonation = c.donor.donorProfile.lastDonationDate
      ? Math.floor(
          (Date.now() - new Date(c.donor.donorProfile.lastDonationDate).getTime()) /
            (1000 * 60 * 60 * 24)
        )
      : null;

    return {
      score,
      distanceKm: distInfo.distanceKm,
      etaMinutes: distInfo.etaMinutes,
      distanceSource: distInfo.source,
      exactMatch: c.exactMatch,
      daysSinceLastDonation,
      responsivenessRate,
      publicDonor: sanitizeDonorForPublicSearch(c.donor, {
        distanceKm: distInfo.distanceKm,
        etaMinutes: distInfo.etaMinutes,
        exactMatch: c.exactMatch,
        score,
        daysSinceLastDonation,
        responsivenessRate,
      }),
    };
  });

  // Sort by deterministic score descending for Top 3 recommendations
  scoredActive.sort((a, b) => b.score - a.score || a.distanceKm - b.distanceKm);

  const recommendedTop3 = scoredActive.slice(0, 3).map((item, idx) => ({
    ...item.publicDonor,
    rank: idx + 1,
  }));

  // Remaining available donors sorted by distance ascending
  const otherAvailableDonors = scoredActive
    .slice(3)
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .map((item) => item.publicDonor);

  // Inactive or ineligible donors sorted by distance ascending
  inactiveDonors.sort((a, b) => a.straightKm - b.straightKm);
  const inactiveSanitized = inactiveDonors.map((c) =>
    sanitizeDonorForPublicSearch(c.donor, {
      distanceKm: roundDistanceKm(c.straightKm),
      etaMinutes: null,
      exactMatch: c.exactMatch,
      ineligibilityReason: !c.eligibility.isEligible
        ? c.eligibility.reasons[0] || "Currently in recovery period"
        : "Availability toggled off",
    })
  );

  return {
    recommendedTop3,
    otherAvailableDonors,
    inactiveDonors: inactiveSanitized,
    meta: {
      totalAvailable: scoredActive.length,
      totalInactive: inactiveSanitized.length,
      distanceSource: topForMatrix.length > 0 ? matrixResults[0]?.source || "haversine" : "haversine",
      allowedBloodGroups: allowedGroups,
    },
  };
};
