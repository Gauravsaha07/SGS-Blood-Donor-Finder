import { DONOR_ELIGIBILITY, INDIAN_PHONE_REGEX } from "../constants/bloodRules.js";
import { fuzzCoordinates } from "./geo.js";

export const normalizeIndianPhone = (rawPhone) => {
  const cleaned = String(rawPhone || "").replace(/[\s-]/g, "");
  if (!INDIAN_PHONE_REGEX.test(cleaned)) {
    return null;
  }
  return cleaned.startsWith("+91") ? cleaned : `+91${cleaned}`;
};

export const calculateAge = (dateOfBirth, referenceDate = new Date()) => {
  const dob = new Date(dateOfBirth);
  if (Number.isNaN(dob.getTime())) return -1;
  let age = referenceDate.getUTCFullYear() - dob.getUTCFullYear();
  const monthDiff = referenceDate.getUTCMonth() - dob.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && referenceDate.getUTCDate() < dob.getUTCDate())) {
    age -= 1;
  }
  return age;
};

export const computeNextEligibleDate = (lastDonationDate, gender = "other") => {
  if (!lastDonationDate) return null;
  const lastDate = new Date(lastDonationDate);
  if (Number.isNaN(lastDate.getTime())) return null;
  const gapDays =
    DONOR_ELIGIBILITY.DONATION_GAP_DAYS[gender] || DONOR_ELIGIBILITY.DONATION_GAP_DAYS.other;
  const nextDate = new Date(lastDate.getTime());
  nextDate.setUTCDate(nextDate.getUTCDate() + gapDays);
  return nextDate;
};

export const evaluateDonorEligibility = (donorProfile, referenceDate = new Date()) => {
  if (!donorProfile) {
    return {
      isEligible: false,
      age: null,
      ageOk: false,
      weightOk: false,
      gapOk: false,
      nextEligibleDate: null,
      daysRemaining: 0,
      reasons: ["Donor profile not completed."],
    };
  }

  const reasons = [];
  const age = calculateAge(donorProfile.dateOfBirth, referenceDate);
  const ageOk = age >= DONOR_ELIGIBILITY.MIN_AGE && age <= DONOR_ELIGIBILITY.MAX_AGE;
  if (!ageOk) {
    reasons.push(
      `Age must be between ${DONOR_ELIGIBILITY.MIN_AGE} and ${DONOR_ELIGIBILITY.MAX_AGE} years (currently ${age}).`
    );
  }

  const weightOk = Number(donorProfile.weightKg) >= DONOR_ELIGIBILITY.MIN_WEIGHT_KG;
  if (!weightOk) {
    reasons.push(`Minimum weight required is ${DONOR_ELIGIBILITY.MIN_WEIGHT_KG} kg.`);
  }

  const nextEligibleDate = computeNextEligibleDate(
    donorProfile.lastDonationDate,
    donorProfile.gender
  );

  let gapOk = true;
  let daysRemaining = 0;

  if (nextEligibleDate) {
    const startOfToday = Date.UTC(
      referenceDate.getUTCFullYear(),
      referenceDate.getUTCMonth(),
      referenceDate.getUTCDate()
    );
    const eligibleUtc = Date.UTC(
      nextEligibleDate.getUTCFullYear(),
      nextEligibleDate.getUTCMonth(),
      nextEligibleDate.getUTCDate()
    );
    if (startOfToday < eligibleUtc) {
      gapOk = false;
      daysRemaining = Math.ceil((eligibleUtc - startOfToday) / (1000 * 60 * 60 * 24));
      reasons.push(
        `Minimum recovery gap after last donation (${DONOR_ELIGIBILITY.DONATION_GAP_DAYS[donorProfile.gender] || 120} days) ends in ${daysRemaining} day(s).`
      );
    }
  }

  return {
    isEligible: ageOk && weightOk && gapOk,
    age,
    ageOk,
    weightOk,
    gapOk,
    nextEligibleDate,
    daysRemaining,
    reasons,
  };
};

export const sanitizeUserForSelf = (userDoc) => {
  const user = userDoc.toObject ? userDoc.toObject() : { ...userDoc };
  delete user.passwordHash;
  const eligibility =
    user.role === "donor" && user.donorProfile ? evaluateDonorEligibility(user.donorProfile) : null;

  return {
    id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    pendingPhone: user.pendingPhone,
    city: user.city,
    avatar: user.avatar || { url: "", publicId: "" },
    role: user.role,
    phoneVerified: user.phoneVerified,
    termsAcceptedAt: user.termsAcceptedAt,
    isActive: user.isActive,
    lastSeenAt: user.lastSeenAt,
    blockedUsers: user.blockedUsers || [],
    donorProfile: user.donorProfile || null,
    eligibility,
    createdAt: user.createdAt,
  };
};

export const sanitizeDonorForPublicSearch = (donor, extras = {}) => {
  const coords = donor.donorProfile?.location?.coordinates || [0, 0];
  const fuzzed = fuzzCoordinates(coords[0], coords[1], String(donor._id));
  const eligibility = evaluateDonorEligibility(donor.donorProfile);

  return {
    id: String(donor._id),
    name: donor.name,
    city: donor.city,
    avatar: { url: donor.avatar?.url || "" },
    bloodGroup: donor.donorProfile?.bloodGroup,
    localityLabel: donor.donorProfile?.localityLabel || donor.city,
    isAvailable: Boolean(donor.donorProfile?.isAvailable),
    isEligible: eligibility.isEligible,
    totalDonations: donor.donorProfile?.totalDonations || 0,
    lastSeenAt: donor.lastSeenAt,
    approximateArea: {
      lat: fuzzed.lat,
      lng: fuzzed.lng,
      radiusMeters: 500,
    },
    ...extras,
  };
};
