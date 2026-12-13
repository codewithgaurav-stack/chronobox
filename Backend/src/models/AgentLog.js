import mongoose from "mongoose";

const agentLogSchema = new mongoose.Schema(
  {
    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Session",
      required: true,
      index: true,
    },
    nodeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "StateNode",
      default: null,
    },
    level: {
      type: String,
      enum: ["info", "warn", "error", "ast", "stdout", "stderr", "thought"],
      default: "info",
    },
    message: {
      type: String,
      required: true,
    },
  },
  { timestamps: true }
);

export const AgentLog = mongoose.model("AgentLog", agentLogSchema);