import cron from "node-cron";
import "colors";
import BloodRequest from "../models/BloodRequest.js";
import Notification from "../models/Notification.js";
import User from "../models/User.js";
import { DONOR_ELIGIBILITY, ESCALATION_STAGES } from "../constants/bloodRules.js";
import { evaluateDonorEligibility } from "../utils/eligibility.js";
import { emitToUser, notifyDonorsForRequest } from "./notificationService.js";

let isRunning = false;
let cronTask = null;

export const runSchedulerTick = async (io = null) => {
  if (isRunning) return;
  isRunning = true;

  const now = new Date();
  let escalatedCount = 0;
  let expiredCount = 0;
  let disabledIneligibleCount = 0;
  let disabledStaleCount = 0;
  let remindedCount = 0;

  try {
    // 1. Expire past-due requests
    const expiredRequests = await BloodRequest.find({
      status: { $in: ["open", "partially_fulfilled"] },
      expiresAt: { $lte: now },
    }).select("_id requester");

    if (expiredRequests.length > 0) {
      const expiredIds = expiredRequests.map((r) => r._id);
      await BloodRequest.updateMany(
        { _id: { $in: expiredIds } },
        { $set: { status: "expired" } }
      );
      await Notification.updateMany(
        {
          type: "blood_request",
          status: "pending",
          "data.requestId": { $in: expiredIds.map(String) },
        },
        { $set: { status: "closed" } }
      );

      for (const reqDoc of expiredRequests) {
        emitToUser(io, reqDoc.requester, "request:updated", {
          requestId: String(reqDoc._id),
          status: "expired",
        });
      }
      expiredCount = expiredRequests.length;
    }

    // 2. Escalate open/partially_fulfilled requests through stages 2 & 3
    const activeRequests = await BloodRequest.find({
      status: { $in: ["open", "partially_fulfilled"] },
      escalationStage: { $lt: 3 },
      expiresAt: { $gt: now },
    });

    for (const reqDoc of activeRequests) {
      const nextStageCfg = ESCALATION_STAGES.find(
        (s) => s.stage === reqDoc.escalationStage + 1
      );
      if (!nextStageCfg) continue;

      const elapsedMin = (now.getTime() - new Date(reqDoc.createdAt).getTime()) / 60000;
      if (elapsedMin >= nextStageCfg.delayMinutes) {
        reqDoc.escalationStage = nextStageCfg.stage;
        reqDoc.lastEscalatedAt = now;
        await reqDoc.save();

        await notifyDonorsForRequest(reqDoc, nextStageCfg.radiusKm, io);
        emitToUser(io, reqDoc.requester, "request:updated", {
          requestId: String(reqDoc._id),
          escalationStage: reqDoc.escalationStage,
        });
        escalatedCount += 1;
      }
    }

    // 3. Check available donors: auto-disable ineligible or stale (>7d + 3d grace), send still_available reminders
    const availableDonors = await User.find({
      role: "donor",
      "donorProfile.isAvailable": true,
    }).select("_id donorProfile");

    const reminderCutoff = new Date(
      now.getTime() - DONOR_ELIGIBILITY.STILL_AVAILABLE_REMINDER_DAYS * 24 * 60 * 60 * 1000
    );
    const autoOffCutoff = new Date(
      now.getTime() - DONOR_ELIGIBILITY.STILL_AVAILABLE_GRACE_DAYS * 24 * 60 * 60 * 1000
    );

    for (const donor of availableDonors) {
      const eligibility = evaluateDonorEligibility(donor.donorProfile, now);
      if (!eligibility.isEligible) {
        await User.updateOne(
          { _id: donor._id },
          {
            $set: {
              "donorProfile.isAvailable": false,
              "donorProfile.nextEligibleDate": eligibility.nextEligibleDate,
            },
          }
        );
        disabledIneligibleCount += 1;
        continue;
      }

      const confirmedAt = donor.donorProfile.availabilityConfirmedAt
        ? new Date(donor.donorProfile.availabilityConfirmedAt)
        : new Date(0);
      const remindedAt = donor.donorProfile.stillAvailableNotifiedAt
        ? new Date(donor.donorProfile.stillAvailableNotifiedAt)
        : null;

      if (remindedAt && remindedAt > confirmedAt && remindedAt <= autoOffCutoff) {
        await User.updateOne(
          { _id: donor._id },
          { $set: { "donorProfile.isAvailable": false } }
        );
        const notif = await Notification.create({
          user: donor._id,
          type: "system",
          title: "Availability turned off due to inactivity",
          body: "We turned off your donor availability after 3 days without confirmation. Turn it back ON whenever you are ready to donate.",
          status: "closed",
          data: {},
        });
        emitToUser(io, donor._id, "notification:new", { notification: notif });
        disabledStaleCount += 1;
      } else if (confirmedAt <= reminderCutoff && (!remindedAt || remindedAt < confirmedAt)) {
        await User.updateOne(
          { _id: donor._id },
          { $set: { "donorProfile.stillAvailableNotifiedAt": now } }
        );
        const notif = await Notification.create({
          user: donor._id,
          type: "still_available",
          title: "Still available to donate blood?",
          body: "You have been marked available for over 7 days. Confirm to stay visible to nearby patients, or your status will turn off in 3 days.",
          status: "pending",
          data: { action: "confirm_availability" },
        });
        emitToUser(io, donor._id, "notification:new", { notification: notif });
        remindedCount += 1;
      }
    }

    if (
      escalatedCount > 0 ||
      expiredCount > 0 ||
      disabledIneligibleCount > 0 ||
      disabledStaleCount > 0 ||
      remindedCount > 0
    ) {
      console.log(
        `[Scheduler] escalated=${escalatedCount} expired=${expiredCount} disabledIneligible=${disabledIneligibleCount} disabledStale=${disabledStaleCount} reminded=${remindedCount}`
          .cyan
      );
    }
  } catch (err) {
    console.error(`[Scheduler Error] ${err.message}`.red);
  } finally {
    isRunning = false;
  }
};

export const startScheduler = (io) => {
  if (cronTask) return cronTask;
  cronTask = cron.schedule("* * * * *", () => {
    runSchedulerTick(io);
  });
  console.log("[Scheduler] Background cron job started (every 1 minute).".green);
  return cronTask;
};

export const stopScheduler = () => {
  if (cronTask) {
    cronTask.stop();
    cronTask = null;
  }
};
