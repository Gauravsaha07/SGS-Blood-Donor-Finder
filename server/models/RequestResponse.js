import mongoose from "mongoose";

const requestResponseSchema = new mongoose.Schema(
  {
    request: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "BloodRequest",
      required: true,
    },
    donor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    status: {
      type: String,
      enum: ["accepted", "declined", "withdrawn", "donated"],
      required: true,
    },
    respondedAt: {
      type: Date,
      default: Date.now,
    },
    conversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Conversation",
      default: null,
    },
  },
  { timestamps: true }
);

requestResponseSchema.index({ request: 1, donor: 1 }, { unique: true });
requestResponseSchema.index({ donor: 1, status: 1 });

const RequestResponse = mongoose.model("RequestResponse", requestResponseSchema);
export default RequestResponse;
