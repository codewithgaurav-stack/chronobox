import mongoose from "mongoose";

const stateNodeSchema = new mongoose.Schema(
  {
    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Session",
      required: true,
      index: true,
    },
    parentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "StateNode",
      default: null,
    },
    childrenIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "StateNode",
      },
    ],
    depth: {
      type: Number,
      default: 0,
    },
    phase: {
      type: String,
      enum: ["root", "plan", "execute", "observe", "fix", "blocked", "rewind"],
      default: "root",
    },
    code: {
      type: String,
      default: "",
    },
    thought: {
      type: String,
      default: "",
    },
    astResult: {
      safe: { type: Boolean, default: true },
      violations: { type: Array, default: [] },
    },
    executionResult: {
      ok: { type: Boolean, default: true },
      exitCode: { type: Number, default: 0 },
      timedOut: { type: Boolean, default: false },
      stdout: { type: String, default: "" },
      stderr: { type: String, default: "" },
    },
  },
  { timestamps: true }
);

export const StateNode = mongoose.model("StateNode", stateNodeSchema);