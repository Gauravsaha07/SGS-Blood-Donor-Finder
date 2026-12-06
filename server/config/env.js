import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { z } from "zod";
import "colors";
import { DEFAULT_GEMINI_MODEL } from "../constants/bloodRules.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootEnvPath = path.resolve(__dirname, "../../.env");

dotenv.config({ path: rootEnvPath });

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(5511),
  DATABASE_URI: z
    .string({ required_error: "DATABASE_URI is required in .env" })
    .min(1, "DATABASE_URI cannot be empty"),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  JWT_SECRET: z
    .string({ required_error: "JWT_SECRET is required in .env" })
    .min(6, "JWT_SECRET must be at least 6 characters"),
  JWT_EXPIRES_IN: z.string().min(1).default("7d"),
  CLIENT_URL: z.string().optional().default(""),
  OTP_MODE: z.enum(["demo", "sms"]).default("demo"),
  OTP_EXPIRES_MINUTES: z.coerce.number().int().positive().default(5),
  OTP_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
  OTP_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().nonnegative().default(30),
  RATE_LIMIT_ENABLED: z
    .string()
    .optional()
    .default("true")
    .transform((v) => v.toLowerCase() !== "false"),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(300),
  GEMINI_API_KEY: z.string().optional().default(""),
  GEMINI_MODEL: z.string().optional().default(""),
  GOOGLE_MAPS_API_KEY: z.string().optional().default(""),
  CLOUDINARY_URL: z.string().optional().default(""),
  CLOUDINARY_CLOUD_NAME: z.string().optional().default(""),
  CLOUDINARY_API_KEY: z.string().optional().default(""),
  CLOUDINARY_API_SECRET: z.string().optional().default(""),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Environment validation failed:".red.bold);
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join(".")}: ${issue.message}`.red);
  }
  process.exit(1);
}

const raw = parsed.data;

const hasPlaceholder = (val) => typeof val === "string" && (val.includes("<") || val.includes(">"));

let cloudinaryConfig = null;
let cloudinaryMode = "disabled";
if (
  raw.CLOUDINARY_CLOUD_NAME &&
  raw.CLOUDINARY_API_KEY &&
  raw.CLOUDINARY_API_SECRET &&
  !hasPlaceholder(raw.CLOUDINARY_CLOUD_NAME) &&
  !hasPlaceholder(raw.CLOUDINARY_API_KEY) &&
  !hasPlaceholder(raw.CLOUDINARY_API_SECRET)
) {
  cloudinaryMode = "keys";
  cloudinaryConfig = {
    cloud_name: raw.CLOUDINARY_CLOUD_NAME,
    api_key: raw.CLOUDINARY_API_KEY,
    api_secret: raw.CLOUDINARY_API_SECRET,
  };
} else if (raw.CLOUDINARY_URL && !hasPlaceholder(raw.CLOUDINARY_URL)) {
  try {
    const parsedUrl = new URL(raw.CLOUDINARY_URL);
    if (
      parsedUrl.protocol === "cloudinary:" &&
      parsedUrl.username &&
      parsedUrl.password &&
      parsedUrl.hostname
    ) {
      cloudinaryMode = "url";
      cloudinaryConfig = {
        cloud_name: parsedUrl.hostname,
      };
    }
  } catch {
    cloudinaryConfig = null;
    cloudinaryMode = "disabled";
  }
}

export const env = {
  ...raw,
  CLIENT_URL: raw.CLIENT_URL && raw.CLIENT_URL.trim() ? raw.CLIENT_URL.trim() : "http://localhost:5173",
  GEMINI_MODEL: raw.GEMINI_MODEL && raw.GEMINI_MODEL.trim() ? raw.GEMINI_MODEL.trim() : DEFAULT_GEMINI_MODEL,
  GEMINI_ENABLED: Boolean(raw.GEMINI_API_KEY && !hasPlaceholder(raw.GEMINI_API_KEY)),
  MAPS_ENABLED: Boolean(raw.GOOGLE_MAPS_API_KEY && !hasPlaceholder(raw.GOOGLE_MAPS_API_KEY)),
  CLOUDINARY_CONFIG: cloudinaryConfig,
  CLOUDINARY_MODE: cloudinaryMode,
  CLOUDINARY_ENABLED: cloudinaryMode !== "disabled",
};

export const logIntegrationStatus = () => {
  if (!env.CLOUDINARY_ENABLED) {
    console.warn(
      "[Config] Cloudinary is not configured correctly (missing or placeholder credentials). Avatar uploads disabled; initials avatars will be used."
        .yellow
    );
  }
  if (!env.GEMINI_ENABLED) {
    console.warn(
      "[Config] GEMINI_API_KEY is not configured. Donor AI insights will use deterministic template fallbacks."
        .yellow
    );
  }
  if (!env.MAPS_ENABLED) {
    console.info(
      "[Config] Using OpenStreetMap + straight-line Haversine distance (GOOGLE_MAPS_API_KEY not set)."
        .cyan
    );
  }
};
