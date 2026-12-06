import DonationRecord from "../models/DonationRecord.js";
import Notification from "../models/Notification.js";
import RequestResponse from "../models/RequestResponse.js";
import { ApiError, sendSuccess } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  computeNextEligibleDate,
  evaluateDonorEligibility,
  sanitizeUserForSelf,
} from "../utils/eligibility.js";

export const upgradeToDonor = asyncHandler(async (req, res) => {
  if (req.user.role === "donor" && req.user.donorProfile) {
    throw new ApiError(400, "Your account already has a Blood Donor profile.", "ALREADY_DONOR");
  }

  const { bloodGroup, dateOfBirth, gender, weightKg, lastDonationDate, location, localityLabel } =
    req.body;

  const now = new Date();
  const nextEligibleDate = computeNextEligibleDate(lastDonationDate, gender);

  const profile = {
    bloodGroup,
    dateOfBirth,
    gender,
    weightKg,
    lastDonationDate: lastDonationDate || null,
    nextEligibleDate,
    location: {
      type: "Point",
      coordinates: [location.lng, location.lat],
    },
    localityLabel,
    healthConsentAt: now,
    totalDonations: 0,
    responsesCount: 0,
    acceptedCount: 0,
  };

  const eligibility = evaluateDonorEligibility(profile, now);
  profile.isAvailable = eligibility.isEligible;
  profile.availabilityConfirmedAt = eligibility.isEligible ? now : null;

  req.user.role = "donor";
  req.user.donorProfile = profile;
  await req.user.save();

  return sendSuccess(res, 200, "You are now registered as a Blood Donor.", {
    user: sanitizeUserForSelf(req.user),
  });
});

export const getDonorProfile = asyncHandler(async (req, res) => {
  const eligibility = evaluateDonorEligibility(req.user.donorProfile);
  return sendSuccess(res, 200, "Donor profile fetched.", {
    donorProfile: req.user.donorProfile,
    eligibility,
  });
});

export const updateDonorProfile = asyncHandler(async (req, res) => {
  const { weightKg, lastDonationDate, location, localityLabel, isAvailable } = req.body;
  const profile = req.user.donorProfile;

  if (weightKg !== undefined) profile.weightKg = weightKg;
  if (lastDonationDate !== undefined) {
    profile.lastDonationDate = lastDonationDate;
    profile.nextEligibleDate = computeNextEligibleDate(lastDonationDate, profile.gender);
  }
  if (location !== undefined) {
    profile.location = {
      type: "Point",
      coordinates: [location.lng, location.lat],
    };
  }
  if (localityLabel !== undefined) profile.localityLabel = localityLabel;

  const eligibility = evaluateDonorEligibility(profile);

  if (!eligibility.isEligible) {
    if (isAvailable === true) {
      throw new ApiError(
        400,
        eligibility.reasons[0] || "You are currently not eligible to turn availability ON.",
        "DONOR_INELIGIBLE",
        {
          reasons: eligibility.reasons,
          nextEligibleDate: eligibility.nextEligibleDate,
          daysRemaining: eligibility.daysRemaining,
        }
      );
    }
    profile.isAvailable = false;
  } else if (isAvailable !== undefined) {
    profile.isAvailable = isAvailable;
    if (isAvailable) {
      profile.availabilityConfirmedAt = new Date();
      profile.stillAvailableNotifiedAt = null;
    }
  }

  await req.user.save();

  return sendSuccess(res, 200, "Donor profile updated.", {
    user: sanitizeUserForSelf(req.user),
    eligibility,
  });
});

export const toggleAvailability = asyncHandler(async (req, res) => {
  const { isAvailable } = req.body;
  const profile = req.user.donorProfile;
  const eligibility = evaluateDonorEligibility(profile);

  if (isAvailable && !eligibility.isEligible) {
    profile.isAvailable = false;
    profile.nextEligibleDate = eligibility.nextEligibleDate;
    await req.user.save();

    throw new ApiError(
      400,
      eligibility.reasons[0] || "You are not currently eligible to turn availability ON.",
      "DONOR_INELIGIBLE",
      {
        reasons: eligibility.reasons,
        nextEligibleDate: eligibility.nextEligibleDate,
        daysRemaining: eligibility.daysRemaining,
      }
    );
  }

  profile.isAvailable = isAvailable;
  if (isAvailable) {
    profile.availabilityConfirmedAt = new Date();
    profile.stillAvailableNotifiedAt = null;
  }

  await req.user.save();

  return sendSuccess(
    res,
    200,
    isAvailable ? "You are now available for emergency blood alerts." : "Your availability is now OFF.",
    {
      user: sanitizeUserForSelf(req.user),
    }
  );
});

export const confirmAvailability = asyncHandler(async (req, res) => {
  const profile = req.user.donorProfile;
  const eligibility = evaluateDonorEligibility(profile);

  if (!eligibility.isEligible) {
    profile.isAvailable = false;
    await req.user.save();
    throw new ApiError(
      400,
      eligibility.reasons[0] || "You are currently ineligible to donate.",
      "DONOR_INELIGIBLE",
      { nextEligibleDate: eligibility.nextEligibleDate }
    );
  }

  profile.isAvailable = true;
  profile.availabilityConfirmedAt = new Date();
  profile.stillAvailableNotifiedAt = null;
  await req.user.save();

  await Notification.updateMany(
    {
      user: req.user._id,
      type: "still_available",
      status: "pending",
    },
    { $set: { status: "accepted", isRead: true } }
  );

  return sendSuccess(res, 200, "Availability confirmed for the next 7 days.", {
    user: sanitizeUserForSelf(req.user),
  });
});

export const getDonorStats = asyncHandler(async (req, res) => {
  const eligibility = evaluateDonorEligibility(req.user.donorProfile);

  const [pendingNearbyCount, recentResponses, recentDonations] = await Promise.all([
    Notification.countDocuments({
      user: req.user._id,
      type: "blood_request",
      status: "pending",
    }),
    RequestResponse.find({ donor: req.user._id })
      .sort({ respondedAt: -1 })
      .limit(5)
      .populate("request", "patientName bloodGroup hospital.name hospital.city status urgency"),
    DonationRecord.find({ donor: req.user._id })
      .sort({ donatedAt: -1 })
      .limit(5),
  ]);

  return sendSuccess(res, 200, "Donor stats fetched.", {
    totalDonations: req.user.donorProfile.totalDonations || 0,
    isAvailable: req.user.donorProfile.isAvailable,
    availabilityConfirmedAt: req.user.donorProfile.availabilityConfirmedAt,
    nextEligibleDate: eligibility.nextEligibleDate,
    eligibility,
    pendingNearbyCount,
    recentResponses,
    recentDonations,
  });
});

export const getDonationHistory = asyncHandler(async (req, res) => {
  const records = await DonationRecord.find({ donor: req.user._id })
    .sort({ donatedAt: -1 })
    .populate("requester", "name city avatar");

  return sendSuccess(res, 200, "Donation history fetched.", {
    donations: records,
  });
});
