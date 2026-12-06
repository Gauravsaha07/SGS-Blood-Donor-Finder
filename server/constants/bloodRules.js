export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

// Recipient <- list of donor blood groups who can donate to this recipient
export const BLOOD_COMPATIBILITY = {
  "A+": ["A+", "A-", "O+", "O-"],
  "A-": ["A-", "O-"],
  "B+": ["B+", "B-", "O+", "O-"],
  "B-": ["B-", "O-"],
  "AB+": ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
  "AB-": ["A-", "B-", "AB-", "O-"],
  "O+": ["O+", "O-"],
  "O-": ["O-"],
};

// Donor -> list of recipient blood groups this donor can donate to
export const DONATES_TO_MAP = BLOOD_GROUPS.reduce((acc, donorGroup) => {
  acc[donorGroup] = BLOOD_GROUPS.filter((recipientGroup) =>
    BLOOD_COMPATIBILITY[recipientGroup].includes(donorGroup)
  );
  return acc;
}, {});

export const DONOR_ELIGIBILITY = {
  MIN_AGE: 18,
  MAX_AGE: 65,
  MIN_WEIGHT_KG: 45,
  DONATION_GAP_DAYS: {
    male: 90,
    female: 120,
    other: 120,
  },
  STILL_AVAILABLE_REMINDER_DAYS: 7,
  STILL_AVAILABLE_GRACE_DAYS: 3,
};

export const REQUEST_LIMITS = {
  MIN_UNITS: 1,
  MAX_UNITS: 10,
  MAX_ACTIVE_REQUESTS: 3,
  MAX_REQUESTS_PER_24H: 5,
  DEFAULT_EXPIRY_HOURS: 72,
};

export const ESCALATION_STAGES = [
  { stage: 1, radiusKm: 5, delayMinutes: 0 },
  { stage: 2, radiusKm: 15, delayMinutes: 10 },
  { stage: 3, radiusKm: 50, delayMinutes: 30 },
];

export const INDIAN_PHONE_REGEX = /^(?:\+91)?[6-9]\d{9}$/;
export const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,64}$/;

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

export const MEDICAL_DISCLAIMER =
  "BloodConnect only coordinates between donors and requesters. It does not replace hospitals, blood banks, or medical professionals. Final donor eligibility is always decided at medical screening.";
