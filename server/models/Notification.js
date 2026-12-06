import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ["blood_request", "request_accepted", "donation_confirmed", "still_available", "system"],
      required: true,
    },
    title: {
      type: String,
      required: true,
      maxlength: 160,
    },
    body: {
      type: String,
      required: true,
      maxlength: 500,
    },
    data: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ["pending", "accepted", "declined", "closed"],
      default: "pending",
    },
  },
  { timestamps: true }
);

notificationSchema.index({ user: 1, createdAt: -1 });
notificationSchema.index({ user: 1, isRead: 1 });
notificationSchema.index({ "data.requestId": 1, status: 1 });

const Notification = mongoose.model("Notification", notificationSchema);
export default Notification;
