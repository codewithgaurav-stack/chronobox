import mongoose from "mongoose";

const sessionSchema = new mongoose.Schema(
  {
    prompt: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ["idle", "running", "completed", "failed", "blocked"],
      default: "idle",
    },
    rootNodeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "StateNode",
      default: null,
    },
    currentNodeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "StateNode",
      default: null,
    },
    maxRetries: {
      type: Number,
      default: 4,
    },
  },
  { timestamps: true }
);

export const Session = mongoose.model("Session", sessionSchema);