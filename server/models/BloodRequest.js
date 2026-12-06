import mongoose from "mongoose";
import { BLOOD_GROUPS } from "../constants/bloodRules.js";

const bloodRequestSchema = new mongoose.Schema(
  {
    requester: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    patientName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    patientAge: {
      type: Number,
      min: 0,
      max: 120,
      default: null,
    },
    bloodGroup: {
      type: String,
      enum: BLOOD_GROUPS,
      required: true,
      index: true,
    },
    unitsRequired: {
      type: Number,
      required: true,
      min: 1,
      max: 10,
    },
    unitsFulfilled: {
      type: Number,
      default: 0,
      min: 0,
    },
    includeCompatible: {
      type: Boolean,
      default: true,
    },
    urgency: {
      type: String,
      enum: ["critical", "within_24h", "planned"],
      required: true,
      default: "critical",
    },
    requiredBy: {
      type: Date,
      required: true,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    hospital: {
      name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 140,
      },
      city: {
        type: String,
        required: true,
        trim: true,
        maxlength: 80,
      },
      address: {
        type: String,
        required: true,
        trim: true,
        maxlength: 240,
      },
      location: {
        type: {
          type: String,
          enum: ["Point"],
          default: "Point",
          required: true,
        },
        coordinates: {
          type: [Number],
          required: true,
        },
      },
    },
    status: {
      type: String,
      enum: ["open", "partially_fulfilled", "fulfilled", "cancelled", "expired"],
      default: "open",
      index: true,
    },
    escalationStage: {
      type: Number,
      min: 1,
      max: 3,
      default: 1,
    },
    lastEscalatedAt: {
      type: Date,
      default: Date.now,
    },
    notifiedDonors: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    declinedDonors: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
  },
  { timestamps: true }
);

bloodRequestSchema.index({ "hospital.location": "2dsphere" });
bloodRequestSchema.index({ status: 1, escalationStage: 1, expiresAt: 1 });
bloodRequestSchema.index({ requester: 1, createdAt: -1 });

const BloodRequest = mongoose.model("BloodRequest", bloodRequestSchema);
export default BloodRequest;
