import mongoose from "mongoose";
import User from "../models/User.js";
import BloodRequest from "../models/BloodRequest.js";
import DonationRecord from "../models/DonationRecord.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const getHealth = asyncHandler(async (_req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  return sendSuccess(res, dbReady ? 200 : 503, dbReady ? "API is healthy" : "Database disconnected", {
    status: dbReady ? "ok" : "degraded",
    db: dbReady ? "connected" : "disconnected",
    uptimeSeconds: Math.round(process.uptime()),
  });
});

export const getPublicStats = asyncHandler(async (_req, res) => {
  const [totalDonors, availableDonors, requestsFulfilled, totalDonations] = await Promise.all([
    User.countDocuments({ role: "donor", isActive: true, phoneVerified: true }),
    User.countDocuments({
      role: "donor",
      isActive: true,
      phoneVerified: true,
      "donorProfile.isAvailable": true,
    }),
    BloodRequest.countDocuments({ status: "fulfilled" }),
    DonationRecord.countDocuments({}),
  ]);

  return sendSuccess(res, 200, "Public impact metrics fetched.", {
    totalDonors,
    availableDonors,
    requestsFulfilled,
    totalDonations,
  });
});
