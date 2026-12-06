import { z } from "zod";
import {
  BLOOD_GROUPS,
  DONOR_ELIGIBILITY,
  INDIAN_PHONE_REGEX,
  PASSWORD_REGEX,
  REQUEST_LIMITS,
} from "../constants/bloodRules.js";
import { calculateAge } from "./eligibility.js";

const passwordSchema = z
  .string()
  .min(8, "Password must be 8 to 64 characters.")
  .max(64, "Password must be 8 to 64 characters.")
  .regex(PASSWORD_REGEX, "Password must contain at least one letter and one number.");

const phoneSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, ""))
  .refine((v) => INDIAN_PHONE_REGEX.test(v), {
    message: "Enter a valid 10-digit Indian mobile number starting with 6-9.",
  });

const coordinatesSchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});

const donorFieldsSchema = z.object({
  bloodGroup: z.enum(BLOOD_GROUPS, { required_error: "Blood group is required." }),
  dateOfBirth: z.coerce.date({ required_error: "Date of birth is required." }).refine(
    (dob) => {
      const age = calculateAge(dob);
      return age >= DONOR_ELIGIBILITY.MIN_AGE && age <= DONOR_ELIGIBILITY.MAX_AGE;
    },
    {
      message: `Donor age must be between ${DONOR_ELIGIBILITY.MIN_AGE} and ${DONOR_ELIGIBILITY.MAX_AGE} years.`,
    }
  ),
  gender: z.enum(["male", "female", "other"], { required_error: "Gender is required." }),
  weightKg: z.coerce
    .number({ required_error: "Weight is required." })
    .min(DONOR_ELIGIBILITY.MIN_WEIGHT_KG, `Minimum donor weight is ${DONOR_ELIGIBILITY.MIN_WEIGHT_KG} kg.`)
    .max(250, "Enter a valid weight in kg."),
  lastDonationDate: z
    .union([z.literal(""), z.null(), z.coerce.date()])
    .optional()
    .transform((v) => (v === "" || v === undefined ? null : v))
    .refine((d) => !d || d <= new Date(), {
      message: "Last donation date cannot be in the future.",
    }),
  location: coordinatesSchema,
  localityLabel: z.string().trim().min(2, "Locality label is required.").max(140),
  healthConsentAccepted: z.literal(true, {
    errorMap: () => ({ message: "You must confirm the donor health eligibility consent." }),
  }),
});

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, "Full name must be at least 2 characters.").max(80),
    email: z.string().trim().email("Enter a valid email address.").toLowerCase(),
    phone: phoneSchema,
    city: z.string().trim().min(2, "City is required.").max(80),
    password: passwordSchema,
    confirmPassword: z.string(),
    role: z.enum(["donor", "requester"]).default("requester"),
    termsAccepted: z.literal(true, {
      errorMap: () => ({ message: "You must accept the terms and medical disclaimer." }),
    }),
    donorProfile: donorFieldsSchema.optional(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  })
  .superRefine((data, ctx) => {
    if (data.role === "donor" && !data.donorProfile) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["donorProfile"],
        message: "Donor details are required when registering as a donor.",
      });
    }
  });

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email.").toLowerCase(),
  password: z.string().min(1, "Password is required."),
});

export const verifyOtpSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, "OTP must be a 6-digit number."),
});

export const resendOtpSchema = z
  .object({
    purpose: z.enum(["register", "phone_change"]).optional(),
  })
  .optional()
  .default({});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required."),
    newPassword: passwordSchema,
    confirmNewPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    path: ["confirmNewPassword"],
    message: "New passwords do not match.",
  });

export const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  city: z.string().trim().min(2).max(80).optional(),
});

export const requestPhoneChangeSchema = z.object({
  phone: phoneSchema,
});

export const donorUpgradeSchema = donorFieldsSchema;

export const updateDonorProfileSchema = z.object({
  weightKg: z.coerce.number().min(30).max(250).optional(),
  lastDonationDate: z
    .union([z.literal(""), z.null(), z.coerce.date()])
    .optional()
    .transform((v) => (v === "" ? null : v))
    .refine((d) => !d || d <= new Date(), {
      message: "Last donation date cannot be in the future.",
    }),
  location: coordinatesSchema.optional(),
  localityLabel: z.string().trim().min(2).max(140).optional(),
  isAvailable: z.boolean().optional(),
});

export const availabilityToggleSchema = z.object({
  isAvailable: z.boolean(),
});

export const createBloodRequestSchema = z.object({
  patientName: z.string().trim().min(2, "Patient name is required.").max(100),
  patientAge: z
    .union([z.literal(""), z.null(), z.coerce.number().int().min(0).max(120)])
    .optional()
    .transform((v) => (v === "" || v === undefined ? null : v)),
  bloodGroup: z.enum(BLOOD_GROUPS),
  unitsRequired: z.coerce
    .number()
    .int()
    .min(REQUEST_LIMITS.MIN_UNITS)
    .max(REQUEST_LIMITS.MAX_UNITS),
  includeCompatible: z.boolean().default(true),
  urgency: z.enum(["critical", "within_24h", "planned"]).default("critical"),
  requiredBy: z.coerce.date().refine((d) => d > new Date(), {
    message: "Required-by date/time must be in the future.",
  }),
  notes: z.string().trim().max(500).optional().default(""),
  hospital: z.object({
    name: z.string().trim().min(2, "Hospital name is required.").max(140),
    city: z.string().trim().min(2, "Hospital city is required.").max(80),
    address: z.string().trim().min(4, "Hospital address/ward is required.").max(240),
    location: coordinatesSchema,
  }),
});

export const respondToRequestSchema = z.object({
  action: z.enum(["accept", "decline", "withdraw"]),
});

export const confirmDonationSchema = z.object({
  donorId: z.string().min(1, "Donor ID is required."),
  units: z.coerce.number().int().min(1).max(10).optional().default(1),
});

export const notifyDonorSchema = z.object({
  donorId: z.string().min(1, "Donor ID is required."),
});

export const searchDonorsQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  bloodGroup: z.enum(BLOOD_GROUPS),
  includeCompatible: z
    .union([z.boolean(), z.string()])
    .optional()
    .default("true")
    .transform((v) => v === true || v === "true"),
});

export const aiInsightsSchema = z.object({
  requestedBloodGroup: z.enum(BLOOD_GROUPS),
  candidates: z
    .array(
      z.object({
        id: z.string().min(1),
        bloodGroup: z.enum(BLOOD_GROUPS),
        exactMatch: z.boolean(),
        distanceKm: z.number().nonnegative(),
        etaMinutes: z.number().nonnegative().nullable().optional(),
        isEligible: z.boolean(),
        isAvailable: z.boolean(),
        daysSinceLastDonation: z.number().nullable().optional(),
        totalDonations: z.number().nonnegative().optional(),
        responsivenessRate: z.number().nullable().optional(),
      })
    )
    .max(5),
});

export const reportChatSchema = z.object({
  conversationId: z.string().min(1, "Conversation ID is required."),
  reason: z.string().trim().min(3, "Reason is required.").max(120),
  details: z.string().trim().max(800).optional().default(""),
});
