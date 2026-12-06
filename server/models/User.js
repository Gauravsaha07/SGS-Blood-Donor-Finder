import mongoose from "mongoose";
import { BLOOD_GROUPS } from "../constants/bloodRules.js";

const geoPointSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["Point"],
    },
    coordinates: {
      type: [Number],
      validate: {
        validator: (coords) =>
          !coords ||
          coords.length === 0 ||
          (coords.length === 2 &&
            typeof coords[0] === "number" &&
            typeof coords[1] === "number" &&
            coords[0] >= -180 &&
            coords[0] <= 180 &&
            coords[1] >= -90 &&
            coords[1] <= 90),
        message: "Coordinates must be [lng, lat]",
      },
    },
  },
  { _id: false }
);

const donorProfileSchema = new mongoose.Schema(
  {
    bloodGroup: {
      type: String,
      enum: BLOOD_GROUPS,
      required: true,
    },
    dateOfBirth: {
      type: Date,
      required: true,
    },
    gender: {
      type: String,
      enum: ["male", "female", "other"],
      required: true,
    },
    weightKg: {
      type: Number,
      required: true,
      min: 30,
      max: 250,
    },
    lastDonationDate: {
      type: Date,
      default: null,
    },
    nextEligibleDate: {
      type: Date,
      default: null,
    },
    isAvailable: {
      type: Boolean,
      default: false,
    },
    availabilityConfirmedAt: {
      type: Date,
      default: null,
    },
    stillAvailableNotifiedAt: {
      type: Date,
      default: null,
    },
    location: {
      type: geoPointSchema,
      required: true,
    },
    localityLabel: {
      type: String,
      trim: true,
      required: true,
      maxlength: 140,
    },
    healthConsentAt: {
      type: Date,
      required: true,
    },
    totalDonations: {
      type: Number,
      default: 0,
      min: 0,
    },
    responsesCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    acceptedCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    city: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    avatar: {
      url: { type: String, default: "" },
      publicId: { type: String, default: "" },
    },
    role: {
      type: String,
      enum: ["donor", "requester"],
      required: true,
      default: "requester",
    },
    phoneVerified: {
      type: Boolean,
      default: false,
    },
    pendingPhone: {
      type: String,
      default: null,
    },
    termsAcceptedAt: {
      type: Date,
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    isDemo: {
      type: Boolean,
      default: false,
    },
    lastSeenAt: {
      type: Date,
      default: Date.now,
    },
    blockedUsers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    donorProfile: {
      type: donorProfileSchema,
      default: undefined,
    },
  },
  {
    timestamps: true,
  }
);

userSchema.index({ "donorProfile.location": "2dsphere" }, { sparse: true });
userSchema.index({ role: 1, phoneVerified: 1, "donorProfile.isAvailable": 1 });
userSchema.index({ "donorProfile.bloodGroup": 1 });

const User = mongoose.model("User", userSchema);
export default User;
