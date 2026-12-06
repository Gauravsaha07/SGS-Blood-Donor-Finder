import { z } from "zod";
import { BLOOD_GROUPS, DONOR_ELIGIBILITY } from "../constants/bloodRules";

export const INDIAN_PHONE_REGEX = /^(?:\+91)?[6-9]\d{9}$/;
export const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,64}$/;

export const calculateAgeClient = (dobString) => {
  if (!dobString) return -1;
  const dob = new Date(dobString);
  if (Number.isNaN(dob.getTime())) return -1;
  const now = new Date();
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const m = now.getUTCMonth() - dob.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < dob.getUTCDate())) {
    age -= 1;
  }
  return age;
};

export const loginFormSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export const donorFieldsFormSchema = z.object({
  bloodGroup: z.enum(BLOOD_GROUPS, { required_error: "Select your blood group." }),
  dateOfBirth: z
    .string()
    .min(1, "Date of birth is required.")
    .refine(
      (val) => {
        const age = calculateAgeClient(val);
        return age >= DONOR_ELIGIBILITY.MIN_AGE && age <= DONOR_ELIGIBILITY.MAX_AGE;
      },
      {
        message: `Donors must be between ${DONOR_ELIGIBILITY.MIN_AGE} and ${DONOR_ELIGIBILITY.MAX_AGE} years old.`,
      }
    ),
  gender: z.enum(["male", "female", "other"], { required_error: "Select gender." }),
  weightKg: z.coerce
    .number()
    .min(DONOR_ELIGIBILITY.MIN_WEIGHT_KG, `Minimum donor weight is ${DONOR_ELIGIBILITY.MIN_WEIGHT_KG} kg.`)
    .max(250, "Enter a valid weight."),
  lastDonationDate: z
    .string()
    .optional()
    .refine((val) => !val || new Date(val) <= new Date(), {
      message: "Last donation date cannot be in the future.",
    }),
  localityLabel: z.string().trim().min(2, "Enter your neighborhood or locality.").max(140),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  healthConsentAccepted: z.literal(true, {
    errorMap: () => ({ message: "Please confirm the donor health eligibility consent." }),
  }),
});
