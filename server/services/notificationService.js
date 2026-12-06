import User from "../models/User.js";
import Notification from "../models/Notification.js";
import BloodRequest from "../models/BloodRequest.js";
import { BLOOD_COMPATIBILITY } from "../constants/bloodRules.js";
import { evaluateDonorEligibility } from "../utils/eligibility.js";
import { haversineDistanceKm, roundDistanceKm } from "../utils/geo.js";

const EARTH_RADIUS_KM = 6371;

export const emitToUser = (io, userId, event, payload) => {
  if (!io || !userId) return;
  io.to(`user:${String(userId)}`).emit(event, payload);
};

export const notifyDonorsForRequest = async (request, radiusKm, io) => {
  const allowedGroups = request.includeCompatible
    ? BLOOD_COMPATIBILITY[request.bloodGroup] || [request.bloodGroup]
    : [request.bloodGroup];

  const [hospLng, hospLat] = request.hospital.location.coordinates;
  const excludeIds = new Set([
    String(request.requester),
    ...(request.notifiedDonors || []).map(String),
    ...(request.declinedDonors || []).map(String),
  ]);

  const requesterUser = await User.findById(request.requester).select("blockedUsers");
  const requesterBlocked = new Set((requesterUser?.blockedUsers || []).map(String));

  const candidates = await User.find({
    role: "donor",
    isActive: true,
    phoneVerified: true,
    "donorProfile.isAvailable": true,
    "donorProfile.bloodGroup": { $in: allowedGroups },
    "donorProfile.location": {
      $geoWithin: {
        $centerSphere: [[hospLng, hospLat], radiusKm / EARTH_RADIUS_KM],
      },
    },
  }).select("name blockedUsers donorProfile");

  const newlyNotifiedIds = [];
  const notificationsToInsert = [];

  for (const donor of candidates) {
    const donorId = String(donor._id);
    if (excludeIds.has(donorId)) continue;
    if (requesterBlocked.has(donorId)) continue;
    if ((donor.blockedUsers || []).map(String).includes(String(request.requester))) continue;

    const eligibility = evaluateDonorEligibility(donor.donorProfile);
    if (!eligibility.isEligible) continue;

    const [dLng, dLat] = donor.donorProfile.location.coordinates;
    const distanceKm = roundDistanceKm(haversineDistanceKm(hospLat, hospLng, dLat, dLng));

    newlyNotifiedIds.push(donor._id);
    notificationsToInsert.push({
      user: donor._id,
      type: "blood_request",
      title: `Urgent ${request.bloodGroup} blood needed (${request.unitsRequired} unit${request.unitsRequired > 1 ? "s" : ""})`,
      body: `${request.hospital.name}, ${request.hospital.city} • ~${distanceKm} km away`,
      status: "pending",
      data: {
        requestId: String(request._id),
        bloodGroup: request.bloodGroup,
        unitsRequired: request.unitsRequired,
        unitsFulfilled: request.unitsFulfilled,
        urgency: request.urgency,
        hospitalName: request.hospital.name,
        city: request.hospital.city,
        distanceKm,
        requiredBy: request.requiredBy,
        expiresAt: request.expiresAt,
      },
    });
  }

  if (notificationsToInsert.length === 0) {
    return 0;
  }

  const created = await Notification.insertMany(notificationsToInsert);
  await BloodRequest.updateOne(
    { _id: request._id },
    { $addToSet: { notifiedDonors: { $each: newlyNotifiedIds } } }
  );

  for (const notif of created) {
    emitToUser(io, notif.user, "notification:new", { notification: notif });
  }

  return created.length;
};

export const notifySpecificDonor = async (request, donor, io) => {
  const [hospLng, hospLat] = request.hospital.location.coordinates;
  const [dLng, dLat] = donor.donorProfile.location.coordinates;
  const distanceKm = roundDistanceKm(haversineDistanceKm(hospLat, hospLng, dLat, dLng));

  const notif = await Notification.create({
    user: donor._id,
    type: "blood_request",
    title: `Direct ${request.bloodGroup} blood request (${request.unitsRequired} unit${request.unitsRequired > 1 ? "s" : ""})`,
    body: `${request.hospital.name}, ${request.hospital.city} • ~${distanceKm} km away`,
    status: "pending",
    data: {
      requestId: String(request._id),
      bloodGroup: request.bloodGroup,
      unitsRequired: request.unitsRequired,
      unitsFulfilled: request.unitsFulfilled,
      urgency: request.urgency,
      hospitalName: request.hospital.name,
      city: request.hospital.city,
      distanceKm,
      requiredBy: request.requiredBy,
      expiresAt: request.expiresAt,
      isDirect: true,
    },
  });

  await BloodRequest.updateOne(
    { _id: request._id },
    { $addToSet: { notifiedDonors: donor._id } }
  );

  emitToUser(io, donor._id, "notification:new", { notification: notif });
  return notif;
};
