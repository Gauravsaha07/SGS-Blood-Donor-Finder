import mongoose from "mongoose";
import { BLOOD_GROUPS } from "../constants/bloodRules.js";

const donationRecordSchema = new mongoose.Schema(
  {
    donor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    requester: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    request: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "BloodRequest",
      required: true,
    },
    bloodGroup: {
      type: String,
      enum: BLOOD_GROUPS,
      required: true,
    },
    units: {
      type: Number,
      required: true,
      min: 1,
      max: 10,
    },
    hospitalName: {
      type: String,
      default: "",
    },
    city: {
      type: String,
      default: "",
    },
    donatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

donationRecordSchema.index({ donor: 1, donatedAt: -1 });

const DonationRecord = mongoose.model("DonationRecord", donationRecordSchema);
export default DonationRecord;
