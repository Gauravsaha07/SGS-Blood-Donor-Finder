import bcrypt from "bcrypt";
import User from "../models/User.js";
import { ApiError, sendSuccess } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  computeNextEligibleDate,
  evaluateDonorEligibility,
  normalizeIndianPhone,
  sanitizeUserForSelf,
} from "../utils/eligibility.js";
import { clearAuthCookie, setAuthCookie, signAuthToken } from "../middleware/auth.js";
import { issueOtp, verifyOtpCode } from "../services/otpService.js";

export const register = asyncHandler(async (req, res) => {
  const { name, email, phone, city, password, role, donorProfile } = req.body;
  const normalizedPhone = normalizeIndianPhone(phone);
  if (!normalizedPhone) {
    throw new ApiError(400, "Enter a valid 10-digit Indian mobile number.", "INVALID_PHONE");
  }

  const existing = await User.findOne({
    $or: [{ email: email.toLowerCase() }, { phone: normalizedPhone }],
  }).select("email phone");

  if (existing) {
    const field = existing.email === email.toLowerCase() ? "email" : "mobile number";
    throw new ApiError(409, `An account with this ${field} already exists.`, "DUPLICATE_USER");
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const now = new Date();

  let builtDonorProfile;
  if (role === "donor" && donorProfile) {
    const nextEligibleDate = computeNextEligibleDate(
      donorProfile.lastDonationDate,
      donorProfile.gender
    );
    const draftProfile = {
      bloodGroup: donorProfile.bloodGroup,
      dateOfBirth: donorProfile.dateOfBirth,
      gender: donorProfile.gender,
      weightKg: donorProfile.weightKg,
      lastDonationDate: donorProfile.lastDonationDate || null,
      nextEligibleDate,
      location: {
        type: "Point",
        coordinates: [donorProfile.location.lng, donorProfile.location.lat],
      },
      localityLabel: donorProfile.localityLabel,
      healthConsentAt: now,
      totalDonations: 0,
      responsesCount: 0,
      acceptedCount: 0,
    };

    const eligibility = evaluateDonorEligibility(draftProfile, now);
    draftProfile.isAvailable = eligibility.isEligible;
    draftProfile.availabilityConfirmedAt = eligibility.isEligible ? now : null;
    builtDonorProfile = draftProfile;
  }

  const user = await User.create({
    name,
    email: email.toLowerCase(),
    phone: normalizedPhone,
    passwordHash,
    city,
    role,
    phoneVerified: false,
    termsAcceptedAt: now,
    donorProfile: builtDonorProfile,
  });

  const otpPayload = await issueOtp({
    userId: user._id,
    phone: user.phone,
    purpose: "register",
    isResend: false,
  });

  const token = signAuthToken(user._id);
  setAuthCookie(res, token);

  return sendSuccess(res, 201, "Registration successful. Please verify your mobile number.", {
    user: sanitizeUserForSelf(user),
    otp: otpPayload,
  });
});

export const verifyOtp = asyncHandler(async (req, res) => {
  if (req.user.phoneVerified) {
    return sendSuccess(res, 200, "Mobile number is already verified.", {
      user: sanitizeUserForSelf(req.user),
    });
  }

  await verifyOtpCode({
    userId: req.user._id,
    purpose: "register",
    code: req.body.code,
  });

  req.user.phoneVerified = true;
  await req.user.save();

  return sendSuccess(res, 200, "Mobile number verified successfully.", {
    user: sanitizeUserForSelf(req.user),
  });
});

export const resendOtp = asyncHandler(async (req, res) => {
  const requestedPurpose = req.body?.purpose;
  const purpose =
    requestedPurpose || (req.user.phoneVerified && req.user.pendingPhone ? "phone_change" : "register");

  if (purpose === "register" && req.user.phoneVerified) {
    throw new ApiError(400, "Your mobile number is already verified.", "ALREADY_VERIFIED");
  }

  if (purpose === "phone_change" && !req.user.pendingPhone) {
    throw new ApiError(400, "No pending phone number change found.", "NO_PENDING_PHONE");
  }

  const targetPhone = purpose === "phone_change" ? req.user.pendingPhone : req.user.phone;
  const otpPayload = await issueOtp({
    userId: req.user._id,
    phone: targetPhone,
    purpose,
    isResend: true,
  });

  return sendSuccess(res, 200, "Verification code sent.", { otp: otpPayload });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() }).select("+passwordHash");

  if (!user || !user.isActive) {
    throw new ApiError(401, "Invalid email or password.", "INVALID_CREDENTIALS");
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid) {
    throw new ApiError(401, "Invalid email or password.", "INVALID_CREDENTIALS");
  }

  user.lastSeenAt = new Date();
  await user.save();

  const token = signAuthToken(user._id);
  setAuthCookie(res, token);

  return sendSuccess(res, 200, "Logged in successfully.", {
    user: sanitizeUserForSelf(user),
  });
});

export const logout = asyncHandler(async (_req, res) => {
  clearAuthCookie(res);
  return sendSuccess(res, 200, "Logged out successfully.");
});

export const getMe = asyncHandler(async (req, res) => {
  return sendSuccess(res, 200, "Current user fetched.", {
    user: sanitizeUserForSelf(req.user),
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select("+passwordHash");
  if (!user) {
    throw new ApiError(404, "User not found.", "NOT_FOUND");
  }

  const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!isMatch) {
    throw new ApiError(400, "Current password is incorrect.", "INVALID_PASSWORD");
  }

  user.passwordHash = await bcrypt.hash(newPassword, 12);
  await user.save();

  return sendSuccess(res, 200, "Password updated successfully.");
});
