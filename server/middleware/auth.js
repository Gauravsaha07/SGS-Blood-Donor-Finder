import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { env } from "../config/env.js";
import { ApiError } from "../utils/apiResponse.js";

export const AUTH_COOKIE_NAME = "bc_token";

const parseExpiresMs = (expiresIn) => {
  if (typeof expiresIn === "number") return expiresIn * 1000;
  const match = String(expiresIn).match(/^(\d+)([smhd])$/i);
  if (!match) return 7 * 24 * 60 * 60 * 1000;
  const num = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
  return num * multipliers[unit];
};

export const signAuthToken = (userId) => {
  return jwt.sign({ sub: String(userId) }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });
};

export const setAuthCookie = (res, token) => {
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: env.NODE_ENV === "production" ? "none" : "lax",
    maxAge: parseExpiresMs(env.JWT_EXPIRES_IN),
    path: "/",
  });
};

export const clearAuthCookie = (res) => {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: env.NODE_ENV === "production" ? "none" : "lax",
    path: "/",
  });
};

export const protect = async (req, _res, next) => {
  try {
    const token = req.cookies?.[AUTH_COOKIE_NAME];
    if (!token) {
      return next(new ApiError(401, "Authentication required. Please log in.", "UNAUTHORIZED"));
    }

    let decoded;
    try {
      decoded = jwt.verify(token, env.JWT_SECRET);
    } catch {
      return next(new ApiError(401, "Session expired or invalid. Please log in again.", "INVALID_TOKEN"));
    }

    const user = await User.findById(decoded.sub);
    if (!user || !user.isActive) {
      return next(new ApiError(401, "Account not found or inactive.", "UNAUTHORIZED"));
    }

    // Throttle lastSeenAt updates to every 2 minutes
    const now = Date.now();
    if (!user.lastSeenAt || now - new Date(user.lastSeenAt).getTime() > 120000) {
      User.updateOne({ _id: user._id }, { $set: { lastSeenAt: new Date(now) } }).catch(() => {});
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
};

export const requireVerified = (req, _res, next) => {
  if (!req.user?.phoneVerified) {
    return next(
      new ApiError(
        403,
        "Please verify your mobile number to continue.",
        "PHONE_NOT_VERIFIED"
      )
    );
  }
  next();
};

export const requireDonor = (req, _res, next) => {
  if (req.user?.role !== "donor" || !req.user?.donorProfile) {
    return next(
      new ApiError(
        403,
        "This feature is available only for registered Blood Donors.",
        "DONOR_REQUIRED"
      )
    );
  }
  next();
};
