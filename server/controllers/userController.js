import User from "../models/User.js";
import { ApiError, sendSuccess } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { normalizeIndianPhone, sanitizeUserForSelf } from "../utils/eligibility.js";
import { deleteAvatar, uploadAvatarBuffer } from "../services/cloudinaryService.js";
import { issueOtp, verifyOtpCode } from "../services/otpService.js";

export const updateMe = asyncHandler(async (req, res) => {
  const { name, city } = req.body;
  if (name !== undefined) req.user.name = name;
  if (city !== undefined) req.user.city = city;

  await req.user.save();

  return sendSuccess(res, 200, "Profile updated.", {
    user: sanitizeUserForSelf(req.user),
  });
});

export const uploadAvatar = asyncHandler(async (req, res) => {
  if (!req.file || !req.file.buffer || req.file.buffer.length === 0) {
    throw new ApiError(400, "Please attach a valid image file (JPG, PNG, or WebP).", "FILE_REQUIRED");
  }

  const uploaded = await uploadAvatarBuffer(req.file.buffer);
  const oldPublicId = req.user.avatar?.publicId;

  req.user.avatar = uploaded;
  await req.user.save();

  if (oldPublicId && oldPublicId !== uploaded.publicId) {
    await deleteAvatar(oldPublicId);
  }

  return sendSuccess(res, 200, "Profile photo updated.", {
    user: sanitizeUserForSelf(req.user),
  });
});

export const removeAvatar = asyncHandler(async (req, res) => {
  const oldPublicId = req.user.avatar?.publicId;
  req.user.avatar = { url: "", publicId: "" };
  await req.user.save();

  if (oldPublicId) {
    await deleteAvatar(oldPublicId);
  }

  return sendSuccess(res, 200, "Profile photo removed.", {
    user: sanitizeUserForSelf(req.user),
  });
});

export const requestPhoneChange = asyncHandler(async (req, res) => {
  const normalized = normalizeIndianPhone(req.body.phone);
  if (!normalized) {
    throw new ApiError(400, "Enter a valid 10-digit Indian mobile number.", "INVALID_PHONE");
  }

  if (normalized === req.user.phone) {
    throw new ApiError(400, "This is already your verified mobile number.", "SAME_PHONE");
  }

  const existing = await User.findOne({
    phone: normalized,
    _id: { $ne: req.user._id },
  }).select("_id");

  if (existing) {
    throw new ApiError(409, "This mobile number is already linked to another account.", "PHONE_IN_USE");
  }

  req.user.pendingPhone = normalized;
  await req.user.save();

  const otpPayload = await issueOtp({
    userId: req.user._id,
    phone: normalized,
    purpose: "phone_change",
    isResend: false,
  });

  return sendSuccess(res, 200, "Verification code sent to your new mobile number.", {
    pendingPhone: normalized,
    otp: otpPayload,
  });
});

export const verifyPhoneChange = asyncHandler(async (req, res) => {
  if (!req.user.pendingPhone) {
    throw new ApiError(400, "No pending phone number change request found.", "NO_PENDING_PHONE");
  }

  await verifyOtpCode({
    userId: req.user._id,
    purpose: "phone_change",
    code: req.body.code,
  });

  const duplicate = await User.findOne({
    phone: req.user.pendingPhone,
    _id: { $ne: req.user._id },
  }).select("_id");

  if (duplicate) {
    req.user.pendingPhone = null;
    await req.user.save();
    throw new ApiError(409, "This mobile number is no longer available.", "PHONE_IN_USE");
  }

  req.user.phone = req.user.pendingPhone;
  req.user.pendingPhone = null;
  req.user.phoneVerified = true;
  await req.user.save();

  return sendSuccess(res, 200, "Mobile number updated and verified.", {
    user: sanitizeUserForSelf(req.user),
  });
});
