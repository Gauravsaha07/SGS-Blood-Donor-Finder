import { env } from "../config/env.js";
import bcrypt from "bcrypt";
import "colors";
import mongoose from "mongoose";
import connectDB from "../config/dbConfig.js";
import User from "../models/User.js";
import BloodRequest from "../models/BloodRequest.js";
import RequestResponse from "../models/RequestResponse.js";
import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import Notification from "../models/Notification.js";
import DonationRecord from "../models/DonationRecord.js";
import { computeNextEligibleDate } from "../utils/eligibility.js";

if (env.NODE_ENV === "production") {
  console.error("Refusing to run seed script in production environment!".red.bold);
  process.exit(1);
}

const CITY_CENTERS = {
  Ujjain: { lat: 23.1793, lng: 75.7849, localities: ["Freeganj", "Nanakheda", "Madhav Nagar", "Rishi Nagar", "Seti Nagar", "Mahakal Area"] },
  Indore: { lat: 22.7196, lng: 75.8577, localities: ["Vijay Nagar", "Palasia", "Bhawarkuan", "Rajwada", "Bicholi Mardana", "Annapurna", "Sudama Nagar"] },
  Bhopal: { lat: 23.2599, lng: 77.4126, localities: ["Arera Colony", "MP Nagar", "Kolar Road", "TT Nagar", "Habibganj", "Shahpura"] },
  Dewas: { lat: 22.9676, lng: 76.0534, localities: ["Civil Lines", "AB Road", "Mukherjee Nagar", "Vikas Nagar", "Station Road", "Alkapuri"] },
};

const DEMO_DONORS = [
  { name: "Rohan Sharma", email: "rohan.donor@bloodconnect.demo", phone: "+919826011001", city: "Indore", bloodGroup: "O+", gender: "male", weightKg: 72, ageYears: 26, daysAgo: 130, isAvailable: true, totalDonations: 4 },
  { name: "Ananya Verma", email: "ananya.donor@bloodconnect.demo", phone: "+919826011002", city: "Indore", bloodGroup: "A+", gender: "female", weightKg: 56, ageYears: 24, daysAgo: 150, isAvailable: true, totalDonations: 2 },
  { name: "Vikram Patel", email: "vikram.donor@bloodconnect.demo", phone: "+919826011003", city: "Indore", bloodGroup: "O-", gender: "male", weightKg: 68, ageYears: 31, daysAgo: 110, isAvailable: true, totalDonations: 6 },
  { name: "Sneha Joshi", email: "sneha.donor@bloodconnect.demo", phone: "+919826011004", city: "Indore", bloodGroup: "B+", gender: "female", weightKg: 54, ageYears: 28, daysAgo: 45, isAvailable: false, totalDonations: 3 },
  { name: "Karan Tiwari", email: "karan.donor@bloodconnect.demo", phone: "+919826011005", city: "Indore", bloodGroup: "AB+", gender: "male", weightKg: 76, ageYears: 29, daysAgo: null, isAvailable: true, totalDonations: 0 },
  { name: "Meera Kulkarni", email: "meera.donor@bloodconnect.demo", phone: "+919826011006", city: "Indore", bloodGroup: "A-", gender: "female", weightKg: 58, ageYears: 34, daysAgo: 200, isAvailable: false, totalDonations: 5 },
  { name: "Aditya Malviya", email: "aditya.donor@bloodconnect.demo", phone: "+919826011007", city: "Indore", bloodGroup: "B-", gender: "male", weightKg: 70, ageYears: 27, daysAgo: 120, isAvailable: true, totalDonations: 2 },

  { name: "Harshvardhan Dubey", email: "harsh.donor@bloodconnect.demo", phone: "+919826022001", city: "Ujjain", bloodGroup: "O+", gender: "male", weightKg: 74, ageYears: 25, daysAgo: 105, isAvailable: true, totalDonations: 3 },
  { name: "Pooja Chouhan", email: "pooja.donor@bloodconnect.demo", phone: "+919826022002", city: "Ujjain", bloodGroup: "A+", gender: "female", weightKg: 52, ageYears: 23, daysAgo: 180, isAvailable: true, totalDonations: 1 },
  { name: "Siddharth Vyas", email: "siddharth.donor@bloodconnect.demo", phone: "+919826022003", city: "Ujjain", bloodGroup: "B+", gender: "male", weightKg: 69, ageYears: 33, daysAgo: 30, isAvailable: false, totalDonations: 4 },
  { name: "Neha Rathore", email: "neha.donor@bloodconnect.demo", phone: "+919826022004", city: "Ujjain", bloodGroup: "AB-", gender: "female", weightKg: 55, ageYears: 29, daysAgo: 160, isAvailable: true, totalDonations: 2 },
  { name: "Manish Solanki", email: "manish.donor@bloodconnect.demo", phone: "+919826022005", city: "Ujjain", bloodGroup: "O-", gender: "male", weightKg: 78, ageYears: 36, daysAgo: 210, isAvailable: true, totalDonations: 7 },
  { name: "Kavita Nagar", email: "kavita.donor@bloodconnect.demo", phone: "+919826022006", city: "Ujjain", bloodGroup: "A-", gender: "female", weightKg: 51, ageYears: 27, daysAgo: null, isAvailable: false, totalDonations: 0 },

  { name: "Pranav Saxena", email: "pranav.donor@bloodconnect.demo", phone: "+919826033001", city: "Bhopal", bloodGroup: "O+", gender: "male", weightKg: 71, ageYears: 30, daysAgo: 115, isAvailable: true, totalDonations: 4 },
  { name: "Ritika Mishra", email: "ritika.donor@bloodconnect.demo", phone: "+919826033002", city: "Bhopal", bloodGroup: "B+", gender: "female", weightKg: 57, ageYears: 26, daysAgo: 140, isAvailable: true, totalDonations: 2 },
  { name: "Arjun Deshmukh", email: "arjun.donor@bloodconnect.demo", phone: "+919826033003", city: "Bhopal", bloodGroup: "A+", gender: "male", weightKg: 75, ageYears: 35, daysAgo: 95, isAvailable: true, totalDonations: 5 },
  { name: "Divya Shrivastava", email: "divya.donor@bloodconnect.demo", phone: "+919826033004", city: "Bhopal", bloodGroup: "AB+", gender: "female", weightKg: 53, ageYears: 24, daysAgo: 20, isAvailable: false, totalDonations: 1 },
  { name: "Nikhil Raghuwanshi", email: "nikhil.donor@bloodconnect.demo", phone: "+919826033005", city: "Bhopal", bloodGroup: "O-", gender: "male", weightKg: 80, ageYears: 32, daysAgo: 180, isAvailable: true, totalDonations: 6 },
  { name: "Tanvi Agrawal", email: "tanvi.donor@bloodconnect.demo", phone: "+919826033006", city: "Bhopal", bloodGroup: "B-", gender: "other", weightKg: 60, ageYears: 28, daysAgo: 145, isAvailable: false, totalDonations: 2 },

  { name: "Deepak Patidar", email: "deepak.donor@bloodconnect.demo", phone: "+919826044001", city: "Dewas", bloodGroup: "A+", gender: "male", weightKg: 67, ageYears: 27, daysAgo: 100, isAvailable: true, totalDonations: 3 },
  { name: "Shruti Sen", email: "shruti.donor@bloodconnect.demo", phone: "+919826044002", city: "Dewas", bloodGroup: "O+", gender: "female", weightKg: 55, ageYears: 25, daysAgo: 135, isAvailable: true, totalDonations: 2 },
  { name: "Rajeshwar Gaud", email: "rajeshwar.donor@bloodconnect.demo", phone: "+919826044003", city: "Dewas", bloodGroup: "B+", gender: "male", weightKg: 73, ageYears: 38, daysAgo: 55, isAvailable: false, totalDonations: 4 },
  { name: "Ishita Gupta", email: "ishita.donor@bloodconnect.demo", phone: "+919826044004", city: "Dewas", bloodGroup: "AB+", gender: "female", weightKg: 50, ageYears: 22, daysAgo: null, isAvailable: true, totalDonations: 0 },
  { name: "Yashwant Choudhary", email: "yashwant.donor@bloodconnect.demo", phone: "+919826044005", city: "Dewas", bloodGroup: "O-", gender: "male", weightKg: 77, ageYears: 34, daysAgo: 150, isAvailable: true, totalDonations: 5 },
  { name: "Pallavi Parmar", email: "pallavi.donor@bloodconnect.demo", phone: "+919826044006", city: "Dewas", bloodGroup: "A-", gender: "female", weightKg: 54, ageYears: 30, daysAgo: 190, isAvailable: true, totalDonations: 3 },
];

const jitterCoord = (center, idx) => {
  const angle = ((idx * 137.5) % 360) * (Math.PI / 180);
  const radiusDeg = 0.008 + (idx % 5) * 0.006; // ~0.9 km to 3.5 km
  return {
    lat: Number((center.lat + radiusDeg * Math.cos(angle)).toFixed(5)),
    lng: Number((center.lng + radiusDeg * Math.sin(angle)).toFixed(5)),
  };
};

const seed = async () => {
  try {
    await connectDB();

    const existingDemoUsers = await User.find({ isDemo: true }).select("_id");
    const demoUserIds = existingDemoUsers.map((u) => u._id);

    if (demoUserIds.length > 0) {
      const demoRequests = await BloodRequest.find({ requester: { $in: demoUserIds } }).select("_id");
      const demoReqIds = demoRequests.map((r) => r._id);

      await Promise.all([
        Message.deleteMany({ sender: { $in: demoUserIds } }),
        Conversation.deleteMany({ participants: { $in: demoUserIds } }),
        Notification.deleteMany({ user: { $in: demoUserIds } }),
        RequestResponse.deleteMany({
          $or: [{ donor: { $in: demoUserIds } }, { request: { $in: demoReqIds } }],
        }),
        DonationRecord.deleteMany({
          $or: [{ donor: { $in: demoUserIds } }, { requester: { $in: demoUserIds } }],
        }),
        BloodRequest.deleteMany({ _id: { $in: demoReqIds } }),
        User.deleteMany({ _id: { $in: demoUserIds } }),
      ]);
      console.log("Cleared previous demo records.".yellow);
    }

    const demoPasswordHash = await bcrypt.hash("BloodDemo@123", 12);
    const now = new Date();

    const donorDocs = [];
    for (let i = 0; i < DEMO_DONORS.length; i += 1) {
      const d = DEMO_DONORS[i];
      const center = CITY_CENTERS[d.city];
      const coords = jitterCoord(center, i);
      const locality = center.localities[i % center.localities.length];

      const dob = new Date(now);
      dob.setUTCFullYear(dob.getUTCFullYear() - d.ageYears);

      const lastDonationDate = d.daysAgo
        ? new Date(now.getTime() - d.daysAgo * 24 * 60 * 60 * 1000)
        : null;
      const nextEligibleDate = computeNextEligibleDate(lastDonationDate, d.gender);

      const created = await User.create({
        name: d.name,
        email: d.email,
        phone: d.phone,
        passwordHash: demoPasswordHash,
        city: d.city,
        role: "donor",
        phoneVerified: true,
        termsAcceptedAt: now,
        isDemo: true,
        lastSeenAt: new Date(now.getTime() - (i % 6) * 1800 * 1000),
        donorProfile: {
          bloodGroup: d.bloodGroup,
          dateOfBirth: dob,
          gender: d.gender,
          weightKg: d.weightKg,
          lastDonationDate,
          nextEligibleDate,
          isAvailable: d.isAvailable,
          availabilityConfirmedAt: d.isAvailable ? now : null,
          location: {
            type: "Point",
            coordinates: [coords.lng, coords.lat],
          },
          localityLabel: `${locality}, ${d.city}`,
          healthConsentAt: now,
          totalDonations: d.totalDonations,
          responsesCount: d.totalDonations + 2,
          acceptedCount: d.totalDonations + 1,
        },
      });
      donorDocs.push(created);
    }

    const requesterAarav = await User.create({
      name: "Aarav Deshpande",
      email: "aarav.requester@bloodconnect.demo",
      phone: "+919826099001",
      passwordHash: demoPasswordHash,
      city: "Indore",
      role: "requester",
      phoneVerified: true,
      termsAcceptedAt: now,
      isDemo: true,
    });

    const requesterPriya = await User.create({
      name: "Priya Rathore",
      email: "priya.requester@bloodconnect.demo",
      phone: "+919826099002",
      passwordHash: demoPasswordHash,
      city: "Ujjain",
      role: "requester",
      phoneVerified: true,
      termsAcceptedAt: now,
      isDemo: true,
    });

    // Create sample requests
    const req1 = await BloodRequest.create({
      requester: requesterAarav._id,
      patientName: "Ramesh Deshpande",
      patientAge: 58,
      bloodGroup: "O+",
      unitsRequired: 2,
      unitsFulfilled: 0,
      includeCompatible: true,
      urgency: "critical",
      requiredBy: new Date(now.getTime() + 6 * 60 * 60 * 1000),
      notes: "Urgent cardiac surgery at ICU Ward 3, Gate 2.",
      hospital: {
        name: "Bombay Hospital Indore",
        city: "Indore",
        address: "Ring Road, Vijay Nagar, Indore",
        location: { type: "Point", coordinates: [75.8937, 22.7533] },
      },
      status: "open",
      escalationStage: 1,
      notifiedDonors: [donorDocs[0]._id, donorDocs[2]._id],
      expiresAt: new Date(now.getTime() + 6 * 60 * 60 * 1000),
    });

    await BloodRequest.create({
      requester: requesterPriya._id,
      patientName: "Sunita Rathore",
      patientAge: 44,
      bloodGroup: "A+",
      unitsRequired: 2,
      unitsFulfilled: 1,
      includeCompatible: true,
      urgency: "within_24h",
      requiredBy: new Date(now.getTime() + 18 * 60 * 60 * 1000),
      notes: "Pre-operative unit needed at Surgical Block.",
      hospital: {
        name: "RD Gardi Medical College Hospital",
        city: "Ujjain",
        address: "Agar Road, Surasa, Ujjain",
        location: { type: "Point", coordinates: [75.7921, 23.2185] },
      },
      status: "partially_fulfilled",
      escalationStage: 2,
      notifiedDonors: [donorDocs[7]._id, donorDocs[8]._id],
      expiresAt: new Date(now.getTime() + 18 * 60 * 60 * 1000),
    });

    const req3 = await BloodRequest.create({
      requester: requesterAarav._id,
      patientName: "Mohan Kulkarni",
      patientAge: 62,
      bloodGroup: "O+",
      unitsRequired: 1,
      unitsFulfilled: 1,
      includeCompatible: true,
      urgency: "planned",
      requiredBy: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000),
      notes: "Completed platelet and whole blood support.",
      hospital: {
        name: "CHL Hospital Indore",
        city: "Indore",
        address: "AB Road, LIG Square, Indore",
        location: { type: "Point", coordinates: [75.8871, 22.7351] },
      },
      status: "fulfilled",
      escalationStage: 1,
      notifiedDonors: [donorDocs[0]._id],
      expiresAt: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000),
    });

    // Conversation & accepted response for req1 with Rohan Sharma
    const conv1 = await Conversation.create({
      participants: [donorDocs[0]._id, requesterAarav._id],
      donor: donorDocs[0]._id,
      requester: requesterAarav._id,
      request: req1._id,
      lastMessage: "I am 15 minutes away from Bombay Hospital.",
      lastMessageAt: now,
      unreadCounts: {
        [String(donorDocs[0]._id)]: 0,
        [String(requesterAarav._id)]: 1,
      },
    });

    await Message.create([
      {
        conversation: conv1._id,
        sender: null,
        type: "system",
        text: "Rohan Sharma (O+) accepted the blood request for Ramesh Deshpande. Share your phone number only if you are comfortable.",
        createdAt: new Date(now.getTime() - 120000),
      },
      {
        conversation: conv1._id,
        sender: donorDocs[0]._id,
        type: "text",
        text: "I am 15 minutes away from Bombay Hospital.",
        createdAt: new Date(now.getTime() - 60000),
      },
    ]);

    await RequestResponse.create({
      request: req1._id,
      donor: donorDocs[0]._id,
      status: "accepted",
      conversation: conv1._id,
    });

    await RequestResponse.create({
      request: req3._id,
      donor: donorDocs[0]._id,
      status: "donated",
    });

    await DonationRecord.create({
      donor: donorDocs[0]._id,
      requester: requesterAarav._id,
      request: req3._id,
      bloodGroup: "O+",
      units: 1,
      hospitalName: "CHL Hospital Indore",
      city: "Indore",
      donatedAt: new Date(now.getTime() - 130 * 24 * 60 * 60 * 1000),
    });

    await Notification.create([
      {
        user: donorDocs[2]._id,
        type: "blood_request",
        title: "Urgent O+ blood needed (2 units)",
        body: "Bombay Hospital Indore, Indore • ~2.8 km away",
        status: "pending",
        data: {
          requestId: String(req1._id),
          bloodGroup: "O+",
          unitsRequired: 2,
          unitsFulfilled: 0,
          urgency: "critical",
          hospitalName: "Bombay Hospital Indore",
          city: "Indore",
          distanceKm: 2.8,
          requiredBy: req1.requiredBy,
          expiresAt: req1.expiresAt,
        },
      },
      {
        user: requesterAarav._id,
        type: "request_accepted",
        title: "Rohan Sharma (O+) accepted your request",
        body: "A private chat is now open for Ramesh Deshpande at Bombay Hospital Indore.",
        status: "accepted",
        data: {
          requestId: String(req1._id),
          conversationId: String(conv1._id),
          donorId: String(donorDocs[0]._id),
          bloodGroup: "O+",
        },
      },
    ]);

    console.log(`Seeded ${donorDocs.length} demo donors, 2 demo requesters, and 3 sample requests!`.green.bold);
    console.log("\nDemo Credentials (Password for all: BloodDemo@123):".cyan.bold);
    console.log("  Donor (Indore, O+, Eligible):    rohan.donor@bloodconnect.demo");
    console.log("  Donor (Indore, O-, Eligible):    vikram.donor@bloodconnect.demo");
    console.log("  Donor (Ujjain, O+, Eligible):    harsh.donor@bloodconnect.demo");
    console.log("  Requester (Indore):              aarav.requester@bloodconnect.demo");
    console.log("  Requester (Ujjain):              priya.requester@bloodconnect.demo\n");
  } catch (error) {
    console.error("Seed failed:".red, error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

seed();
