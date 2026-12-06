import crypto from "crypto";
import Otp from "../models/Otp.js";
import { env } from "../config/env.js";
import { ApiError } from "../utils/apiResponse.js";

const hashOtpCode = (code) => {
  return crypto.createHmac("sha256", env.JWT_SECRET).update(String(code)).digest("hex");
};

const sendSmsOtpProvider = async (_phone, _code) => {
  throw new ApiError(
    501,
    "SMS OTP provider is not implemented yet. Configure an SMS gateway (MSG91/Twilio) or set OTP_MODE=demo.",
    "SMS_PROVIDER_NOT_IMPLEMENTED"
  );
};

export const issueOtp = async ({ userId, phone, purpose, isResend = false }) => {
  const existing = await Otp.findOne({ userId, purpose });
  const now = new Date();

  if (existing && isResend) {
    const elapsedSeconds = Math.floor((now.getTime() - new Date(existing.lastSentAt).getTime()) / 1000);
    if (elapsedSeconds < env.OTP_RESEND_COOLDOWN_SECONDS) {
      const waitSeconds = env.OTP_RESEND_COOLDOWN_SECONDS - elapsedSeconds;
      throw new ApiError(
        429,
        `Please wait ${waitSeconds} second(s) before requesting a new OTP.`,
        "OTP_COOLDOWN",
        { waitSeconds }
      );
    }
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const codeHash = hashOtpCode(code);
  const expiresAt = new Date(now.getTime() + env.OTP_EXPIRES_MINUTES * 60 * 1000);

  if (env.OTP_MODE === "sms") {
    await sendSmsOtpProvider(phone, code);
  }

  await Otp.findOneAndUpdate(
    { userId, purpose },
    {
      $set: {
        codeHash,
        expiresAt,
        attempts: 0,
        lastSentAt: now,
      },
    },
    { upsert: true, new: true }
  );

  const payload = {
    mode: env.OTP_MODE,
    expiresAt,
    expiresInMinutes: env.OTP_EXPIRES_MINUTES,
    resendCooldownSeconds: env.OTP_RESEND_COOLDOWN_SECONDS,
  };

  // NEVER return demoOtp outside demo mode
  if (env.OTP_MODE === "demo") {
    payload.demoOtp = code;
  }

  return payload;
};

export const verifyOtpCode = async ({ userId, purpose, code }) => {
  const record = await Otp.findOne({ userId, purpose });
  if (!record) {
    throw new ApiError(400, "No active OTP found. Please request a new code.", "OTP_NOT_FOUND");
  }

  if (new Date() > new Date(record.expiresAt)) {
    await Otp.deleteOne({ _id: record._id });
    throw new ApiError(400, "OTP has expired. Please request a new code.", "OTP_EXPIRED");
  }

  if (record.attempts >= env.OTP_MAX_ATTEMPTS) {
    throw new ApiError(
      429,
      "Maximum OTP verification attempts reached. Please request a new code.",
      "OTP_MAX_ATTEMPTS"
    );
  }

  const candidateHash = hashOtpCode(code);
  const expectedBuf = Buffer.from(record.codeHash, "hex");
  const candidateBuf = Buffer.from(candidateHash, "hex");
  const isMatch =
    expectedBuf.length === candidateBuf.length && crypto.timingSafeEqual(expectedBuf, candidateBuf);

  if (!isMatch) {
    const updated = await Otp.findOneAndUpdate(
      { _id: record._id },
      { $inc: { attempts: 1 } },
      { new: true }
    );
    const remaining = Math.max(0, env.OTP_MAX_ATTEMPTS - (updated?.attempts || 0));
    throw new ApiError(
      400,
      remaining > 0
        ? `Invalid verification code. ${remaining} attempt(s) remaining.`
        : "Invalid verification code. Maximum attempts reached; please resend OTP.",
      "OTP_INVALID",
      { attemptsRemaining: remaining }
    );
  }

  await Otp.deleteOne({ _id: record._id });
  return true;
};
