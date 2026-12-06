import BloodRequest from "../models/BloodRequest.js";
import RequestResponse from "../models/RequestResponse.js";
import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import Notification from "../models/Notification.js";
import DonationRecord from "../models/DonationRecord.js";
import User from "../models/User.js";
import { ESCALATION_STAGES, REQUEST_LIMITS } from "../constants/bloodRules.js";
import { ApiError, sendSuccess } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { computeNextEligibleDate, evaluateDonorEligibility } from "../utils/eligibility.js";
import {
  emitToUser,
  notifyDonorsForRequest,
  notifySpecificDonor,
} from "../services/notificationService.js";

const buildAcceptedDonorSummary = (responseDoc) => ({
  responseId: String(responseDoc._id),
  donorId: String(responseDoc.donor._id),
  name: responseDoc.donor.name,
  city: responseDoc.donor.city,
  avatar: { url: responseDoc.donor.avatar?.url || "" },
  bloodGroup: responseDoc.donor.donorProfile?.bloodGroup || null,
  status: responseDoc.status,
  respondedAt: responseDoc.respondedAt,
  conversationId: responseDoc.conversation ? String(responseDoc.conversation) : null,
});

export const createBloodRequest = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const now = new Date();

  const [activeCount, recentCount] = await Promise.all([
    BloodRequest.countDocuments({
      requester: userId,
      status: { $in: ["open", "partially_fulfilled"] },
    }),
    BloodRequest.countDocuments({
      requester: userId,
      createdAt: { $gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) },
    }),
  ]);

  if (activeCount >= REQUEST_LIMITS.MAX_ACTIVE_REQUESTS) {
    throw new ApiError(
      400,
      `You can have at most ${REQUEST_LIMITS.MAX_ACTIVE_REQUESTS} active blood requests at a time.`,
      "ACTIVE_REQUEST_LIMIT"
    );
  }

  if (recentCount >= REQUEST_LIMITS.MAX_REQUESTS_PER_24H) {
    throw new ApiError(
      429,
      `You can create at most ${REQUEST_LIMITS.MAX_REQUESTS_PER_24H} blood requests within 24 hours.`,
      "DAILY_REQUEST_LIMIT"
    );
  }

  const {
    patientName,
    patientAge,
    bloodGroup,
    unitsRequired,
    includeCompatible,
    urgency,
    requiredBy,
    notes,
    hospital,
  } = req.body;

  const defaultExpiry = new Date(
    now.getTime() + REQUEST_LIMITS.DEFAULT_EXPIRY_HOURS * 60 * 60 * 1000
  );
  const expiresAt = requiredBy ? new Date(requiredBy) : defaultExpiry;

  const request = await BloodRequest.create({
    requester: userId,
    patientName,
    patientAge: patientAge ?? null,
    bloodGroup,
    unitsRequired,
    includeCompatible,
    urgency,
    requiredBy: expiresAt,
    notes: notes || "",
    hospital: {
      name: hospital.name,
      city: hospital.city,
      address: hospital.address,
      location: {
        type: "Point",
        coordinates: [hospital.location.lng, hospital.location.lat],
      },
    },
    status: "open",
    escalationStage: 1,
    lastEscalatedAt: now,
    expiresAt,
  });

  const io = req.app.get("io");
  const notifiedCount = await notifyDonorsForRequest(request, ESCALATION_STAGES[0].radiusKm, io);
  const freshRequest = await BloodRequest.findById(request._id);

  return sendSuccess(
    res,
    201,
    `Blood request created. ${notifiedCount} nearby eligible donor(s) notified.`,
    {
      request: freshRequest,
      notifiedCount,
    }
  );
});

export const getMyRequests = asyncHandler(async (req, res) => {
  const requests = await BloodRequest.find({ requester: req.user._id }).sort({ createdAt: -1 });
  const requestIds = requests.map((r) => r._id);

  const responses = await RequestResponse.find({
    request: { $in: requestIds },
    status: { $in: ["accepted", "donated"] },
  }).populate("donor", "name city avatar donorProfile.bloodGroup");

  const byRequest = new Map();
  for (const resp of responses) {
    const key = String(resp.request);
    if (!byRequest.has(key)) byRequest.set(key, []);
    if (resp.donor) {
      byRequest.get(key).push(buildAcceptedDonorSummary(resp));
    }
  }

  const enriched = requests.map((r) => {
    const obj = r.toObject();
    obj.notifiedCount = (r.notifiedDonors || []).length;
    obj.acceptedDonors = byRequest.get(String(r._id)) || [];
    return obj;
  });

  return sendSuccess(res, 200, "Your blood requests fetched.", {
    requests: enriched,
  });
});

export const getRequestById = asyncHandler(async (req, res) => {
  const request = await BloodRequest.findById(req.params.id).populate(
    "requester",
    "name city avatar"
  );

  if (!request) {
    throw new ApiError(404, "Blood request not found.", "REQUEST_NOT_FOUND");
  }

  const userId = String(req.user._id);
  const isRequester = String(request.requester._id) === userId;
  const isNotified = (request.notifiedDonors || []).map(String).includes(userId);
  const existingResponse = await RequestResponse.findOne({
    request: request._id,
    donor: req.user._id,
  });

  if (!isRequester && !isNotified && !existingResponse) {
    throw new ApiError(403, "You are not authorized to view this blood request.", "FORBIDDEN");
  }

  const result = request.toObject();
  result.notifiedCount = (request.notifiedDonors || []).length;
  // Never leak full lists of notified/declined donor IDs to other donors
  if (!isRequester) {
    delete result.notifiedDonors;
    delete result.declinedDonors;
    result.myResponse = existingResponse
      ? {
          status: existingResponse.status,
          respondedAt: existingResponse.respondedAt,
          conversationId: existingResponse.conversation
            ? String(existingResponse.conversation)
            : null,
        }
      : null;
  } else {
    const responses = await RequestResponse.find({
      request: request._id,
      status: { $in: ["accepted", "donated", "withdrawn"] },
    }).populate("donor", "name city avatar donorProfile.bloodGroup");
    result.acceptedDonors = responses
      .filter((resp) => resp.donor)
      .map(buildAcceptedDonorSummary);
  }

  return sendSuccess(res, 200, "Blood request fetched.", {
    request: result,
    isRequester,
  });
});

export const cancelRequest = asyncHandler(async (req, res) => {
  const request = await BloodRequest.findById(req.params.id);
  if (!request) {
    throw new ApiError(404, "Blood request not found.", "REQUEST_NOT_FOUND");
  }

  if (String(request.requester) !== String(req.user._id)) {
    throw new ApiError(403, "Only the requester can cancel this request.", "FORBIDDEN");
  }

  if (!["open", "partially_fulfilled"].includes(request.status)) {
    throw new ApiError(400, `Cannot cancel a request that is ${request.status}.`, "INVALID_STATUS");
  }

  request.status = "cancelled";
  await request.save();

  await Notification.updateMany(
    {
      type: "blood_request",
      status: "pending",
      "data.requestId": String(request._id),
    },
    { $set: { status: "closed" } }
  );

  const io = req.app.get("io");
  const acceptedResponses = await RequestResponse.find({
    request: request._id,
    status: "accepted",
  }).select("donor");

  for (const resp of acceptedResponses) {
    emitToUser(io, resp.donor, "request:updated", {
      requestId: String(request._id),
      status: "cancelled",
    });
  }

  return sendSuccess(res, 200, "Blood request cancelled.", { request });
});

export const respondToRequest = asyncHandler(async (req, res) => {
  const { action } = req.body;
  const donorId = req.user._id;
  const request = await BloodRequest.findById(req.params.id);

  if (!request) {
    throw new ApiError(404, "Blood request not found.", "REQUEST_NOT_FOUND");
  }

  if (String(request.requester) === String(donorId)) {
    throw new ApiError(400, "You cannot respond to your own blood request.", "SELF_RESPONSE");
  }

  const now = new Date();
  if (
    ["open", "partially_fulfilled"].includes(request.status) &&
    new Date(request.expiresAt) <= now
  ) {
    request.status = "expired";
    await request.save();
  }

  if (!["open", "partially_fulfilled"].includes(request.status)) {
    throw new ApiError(
      400,
      `This blood request is already ${request.status}.`,
      "REQUEST_CLOSED"
    );
  }

  const existingResponse = await RequestResponse.findOne({
    request: request._id,
    donor: donorId,
  });

  const io = req.app.get("io");

  if (action === "accept") {
    const eligibility = evaluateDonorEligibility(req.user.donorProfile, now);
    if (!eligibility.isEligible) {
      throw new ApiError(
        400,
        eligibility.reasons[0] || "You are not currently eligible to donate.",
        "DONOR_INELIGIBLE"
      );
    }

    const requesterUser = await User.findById(request.requester).select("blockedUsers name");
    const isBlocked =
      (requesterUser?.blockedUsers || []).map(String).includes(String(donorId)) ||
      (req.user.blockedUsers || []).map(String).includes(String(request.requester));
    if (isBlocked) {
      throw new ApiError(403, "Unable to respond to this request.", "BLOCKED");
    }

    if (existingResponse?.status === "donated") {
      throw new ApiError(400, "Your donation for this request has already been confirmed.", "ALREADY_DONATED");
    }

    if (existingResponse?.status === "accepted") {
      return sendSuccess(res, 200, "You have already accepted this request.", {
        response: existingResponse,
        conversationId: existingResponse.conversation ? String(existingResponse.conversation) : null,
      });
    }

    // Atomically create or fetch conversation
    const conversation = await Conversation.findOneAndUpdate(
      {
        request: request._id,
        donor: donorId,
        requester: request.requester,
      },
      {
        $setOnInsert: {
          participants: [donorId, request.requester],
          donor: donorId,
          requester: request.requester,
          request: request._id,
          lastMessage: "Coordination chat opened.",
          lastMessageAt: now,
          unreadCounts: {
            [String(donorId)]: 0,
            [String(request.requester)]: 1,
          },
        },
      },
      { upsert: true, new: true }
    );

    const existingMsgCount = await Message.countDocuments({ conversation: conversation._id });
    if (existingMsgCount === 0) {
      await Message.create({
        conversation: conversation._id,
        sender: null,
        type: "system",
        text: `${req.user.name} (${req.user.donorProfile.bloodGroup}) accepted the blood request for ${request.patientName} at ${request.hospital.name}. Share your phone number only if you are comfortable.`,
        deliveredAt: now,
      });
    }

    const updatedResponse = await RequestResponse.findOneAndUpdate(
      { request: request._id, donor: donorId },
      {
        $set: {
          status: "accepted",
          respondedAt: now,
          conversation: conversation._id,
        },
      },
      { upsert: true, new: true }
    );

    await BloodRequest.updateOne(
      { _id: request._id },
      {
        $pull: { declinedDonors: donorId },
        $addToSet: { notifiedDonors: donorId },
      }
    );

    const incFields = { "donorProfile.acceptedCount": 1 };
    if (!existingResponse) incFields["donorProfile.responsesCount"] = 1;
    await User.updateOne({ _id: donorId }, { $inc: incFields });

    await Notification.updateMany(
      {
        user: donorId,
        type: "blood_request",
        "data.requestId": String(request._id),
      },
      {
        $set: {
          status: "accepted",
          isRead: true,
          "data.conversationId": String(conversation._id),
        },
      }
    );

    const requesterNotif = await Notification.create({
      user: request.requester,
      type: "request_accepted",
      title: `${req.user.name} (${req.user.donorProfile.bloodGroup}) accepted your request`,
      body: `A private chat is now open for ${request.patientName} at ${request.hospital.name}.`,
      status: "accepted",
      data: {
        requestId: String(request._id),
        conversationId: String(conversation._id),
        donorId: String(donorId),
        bloodGroup: req.user.donorProfile.bloodGroup,
      },
    });

    emitToUser(io, request.requester, "notification:new", { notification: requesterNotif });
    emitToUser(io, request.requester, "request:accepted", {
      requestId: String(request._id),
      conversationId: String(conversation._id),
      donor: {
        id: String(donorId),
        name: req.user.name,
        bloodGroup: req.user.donorProfile.bloodGroup,
        avatar: req.user.avatar,
      },
    });
    emitToUser(io, request.requester, "request:updated", {
      requestId: String(request._id),
    });

    return sendSuccess(res, 200, "Request accepted! Private chat is now open.", {
      response: updatedResponse,
      conversationId: String(conversation._id),
    });
  }

  if (action === "decline") {
    if (existingResponse?.status === "accepted" || existingResponse?.status === "donated") {
      throw new ApiError(400, "Cannot decline an already accepted request. Use withdraw instead.", "INVALID_ACTION");
    }

    if (existingResponse?.status === "declined") {
      return sendSuccess(res, 200, "Request already declined.", { response: existingResponse });
    }

    const updatedResponse = await RequestResponse.findOneAndUpdate(
      { request: request._id, donor: donorId },
      { $set: { status: "declined", respondedAt: now } },
      { upsert: true, new: true }
    );

    await BloodRequest.updateOne(
      { _id: request._id },
      { $addToSet: { declinedDonors: donorId } }
    );

    if (!existingResponse) {
      await User.updateOne({ _id: donorId }, { $inc: { "donorProfile.responsesCount": 1 } });
    }

    await Notification.updateMany(
      {
        user: donorId,
        type: "blood_request",
        "data.requestId": String(request._id),
      },
      { $set: { status: "declined", isRead: true } }
    );

    return sendSuccess(res, 200, "Request declined.", { response: updatedResponse });
  }

  // withdraw
  if (!existingResponse || existingResponse.status !== "accepted") {
    throw new ApiError(400, "You can only withdraw an accepted response.", "INVALID_ACTION");
  }

  existingResponse.status = "withdrawn";
  existingResponse.respondedAt = now;
  await existingResponse.save();

  emitToUser(io, request.requester, "request:updated", {
    requestId: String(request._id),
  });

  return sendSuccess(res, 200, "You have withdrawn your acceptance.", {
    response: existingResponse,
  });
});

export const confirmDonation = asyncHandler(async (req, res) => {
  const { donorId, units } = req.body;
  const now = new Date();

  const request = await BloodRequest.findById(req.params.id);
  if (!request) {
    throw new ApiError(404, "Blood request not found.", "REQUEST_NOT_FOUND");
  }

  if (String(request.requester) !== String(req.user._id)) {
    throw new ApiError(403, "Only the requester can confirm a donation.", "FORBIDDEN");
  }

  if (!["open", "partially_fulfilled"].includes(request.status)) {
    throw new ApiError(400, `Cannot confirm donation for a ${request.status} request.`, "REQUEST_CLOSED");
  }

  const confirmedResponse = await RequestResponse.findOneAndUpdate(
    {
      request: request._id,
      donor: donorId,
      status: "accepted",
    },
    { $set: { status: "donated", respondedAt: now } },
    { new: true }
  );

  if (!confirmedResponse) {
    throw new ApiError(
      400,
      "Donor has not accepted this request or donation was already confirmed.",
      "CANNOT_CONFIRM"
    );
  }

  const donor = await User.findById(donorId);
  if (!donor || !donor.donorProfile) {
    throw new ApiError(404, "Donor account not found.", "DONOR_NOT_FOUND");
  }

  const incrementedReq = await BloodRequest.findOneAndUpdate(
    {
      _id: request._id,
      status: { $in: ["open", "partially_fulfilled"] },
    },
    { $inc: { unitsFulfilled: units } },
    { new: true }
  );

  if (!incrementedReq) {
    throw new ApiError(400, "Request could not be updated.", "UPDATE_FAILED");
  }

  const isNowFulfilled = incrementedReq.unitsFulfilled >= incrementedReq.unitsRequired;
  incrementedReq.status = isNowFulfilled ? "fulfilled" : "partially_fulfilled";
  await incrementedReq.save();

  if (isNowFulfilled) {
    await Notification.updateMany(
      {
        type: "blood_request",
        status: "pending",
        "data.requestId": String(request._id),
      },
      { $set: { status: "closed" } }
    );
  }

  const donationRecord = await DonationRecord.create({
    donor: donor._id,
    requester: req.user._id,
    request: request._id,
    bloodGroup: donor.donorProfile.bloodGroup,
    units,
    hospitalName: request.hospital.name,
    city: request.hospital.city,
    donatedAt: now,
  });

  const nextEligibleDate = computeNextEligibleDate(now, donor.donorProfile.gender);
  await User.updateOne(
    { _id: donor._id },
    {
      $set: {
        "donorProfile.lastDonationDate": now,
        "donorProfile.nextEligibleDate": nextEligibleDate,
        "donorProfile.isAvailable": false,
      },
      $inc: { "donorProfile.totalDonations": 1 },
    }
  );

  const donorNotif = await Notification.create({
    user: donor._id,
    type: "donation_confirmed",
    title: "Thank you for saving a life!",
    body: `Your donation at ${request.hospital.name} was confirmed. Your availability has been turned OFF for your recovery period.`,
    status: "closed",
    data: {
      requestId: String(request._id),
      donationRecordId: String(donationRecord._id),
      nextEligibleDate,
    },
  });

  const io = req.app.get("io");
  emitToUser(io, donor._id, "notification:new", { notification: donorNotif });
  emitToUser(io, donor._id, "request:updated", {
    requestId: String(request._id),
    status: incrementedReq.status,
  });
  emitToUser(io, req.user._id, "request:updated", {
    requestId: String(request._id),
    status: incrementedReq.status,
    unitsFulfilled: incrementedReq.unitsFulfilled,
  });

  return sendSuccess(res, 200, "Donation confirmed and donor records updated.", {
    request: incrementedReq,
    donationRecord,
  });
});

export const notifyDonorDirect = asyncHandler(async (req, res) => {
  const { donorId } = req.body;
  const request = await BloodRequest.findById(req.params.id);

  if (!request) {
    throw new ApiError(404, "Blood request not found.", "REQUEST_NOT_FOUND");
  }

  if (String(request.requester) !== String(req.user._id)) {
    throw new ApiError(403, "Only the requester can notify donors for this request.", "FORBIDDEN");
  }

  if (!["open", "partially_fulfilled"].includes(request.status)) {
    throw new ApiError(400, "Cannot send notifications for a closed blood request.", "REQUEST_CLOSED");
  }

  if (String(donorId) === String(req.user._id)) {
    throw new ApiError(400, "You cannot notify yourself.", "SELF_NOTIFY");
  }

  if ((request.notifiedDonors || []).map(String).includes(String(donorId))) {
    return sendSuccess(res, 200, "This donor has already been notified for this request.", {
      alreadyNotified: true,
    });
  }

  if ((request.declinedDonors || []).map(String).includes(String(donorId))) {
    throw new ApiError(400, "This donor previously declined this request.", "DONOR_DECLINED");
  }

  const donor = await User.findById(donorId).select("name role isActive phoneVerified blockedUsers donorProfile");
  if (!donor || donor.role !== "donor" || !donor.isActive || !donor.phoneVerified || !donor.donorProfile) {
    throw new ApiError(404, "Eligible donor not found.", "DONOR_NOT_FOUND");
  }

  const isBlocked =
    (req.user.blockedUsers || []).map(String).includes(String(donor._id)) ||
    (donor.blockedUsers || []).map(String).includes(String(req.user._id));
  if (isBlocked) {
    throw new ApiError(403, "Cannot notify this donor.", "BLOCKED");
  }

  const eligibility = evaluateDonorEligibility(donor.donorProfile);
  if (!donor.donorProfile.isAvailable || !eligibility.isEligible) {
    throw new ApiError(400, "This donor is currently unavailable or ineligible.", "DONOR_UNAVAILABLE");
  }

  const io = req.app.get("io");
  await notifySpecificDonor(request, donor, io);

  return sendSuccess(res, 200, `Emergency request sent to ${donor.name}.`, {
    notified: true,
  });
});
