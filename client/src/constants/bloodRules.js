export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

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

export const DONATES_TO = BLOOD_GROUPS.reduce((acc, donor) => {
  acc[donor] = BLOOD_GROUPS.filter((recipient) =>
    BLOOD_COMPATIBILITY[recipient].includes(donor)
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
};

export const URGENCY_OPTIONS = [
  { value: "critical", label: "Critical (Immediate)", badgeClass: "bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300" },
  { value: "within_24h", label: "Within 24 Hours", badgeClass: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300" },
  { value: "planned", label: "Planned Procedure", badgeClass: "bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300" },
];

export const DEFAULT_CITY_COORDS = {
  Indore: { lat: 22.7196, lng: 75.8577 },
  Ujjain: { lat: 23.1793, lng: 75.7849 },
  Bhopal: { lat: 23.2599, lng: 77.4126 },
  Dewas: { lat: 22.9676, lng: 76.0534 },
};

export const MEDICAL_DISCLAIMER =
  "BloodConnect only coordinates between donors and requesters. It does not replace hospitals, blood banks, or medical professionals. Final donor eligibility is always decided at medical screening.";
