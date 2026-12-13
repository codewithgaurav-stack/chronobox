import { StateNode } from "../models/StateNode.js";
import { Session } from "../models/Session.js";

export async function createRootNode(sessionId, prompt) {
  const root = await StateNode.create({
    sessionId,
    parentId: null,
    childrenIds: [],
    depth: 0,
    phase: "root",
    thought: `Initialized session for task: ${prompt}`,
    code: "",
  });

  await Session.findByIdAndUpdate(sessionId, {
    rootNodeId: root._id,
    currentNodeId: root._id,
  });

  return root;
}

export async function appendChildNode({
  sessionId,
  parentId,
  phase = "execute",
  code = "",
  thought = "",
  astResult = { safe: true, violations: [] },
  executionResult = { ok: true, exitCode: 0, timedOut: false, stdout: "", stderr: "" },
}) {
  const parent = await StateNode.findById(parentId);
  if (!parent) {
    throw new Error(`Parent StateNode not found: ${parentId}`);
  }

  const child = await StateNode.create({
    sessionId,
    parentId: parent._id,
    childrenIds: [],
    depth: parent.depth + 1,
    phase,
    code,
    thought,
    astResult,
    executionResult,
  });

  parent.childrenIds.push(child._id);
  await parent.save();

  await Session.findByIdAndUpdate(sessionId, {
    currentNodeId: child._id,
  });

  return child;
}

export async function getTreeBySession(sessionId) {
  const nodes = await StateNode.find({ sessionId }).sort({ createdAt: 1 }).lean();
  const map = new Map();

  for (const node of nodes) {
    map.set(String(node._id), {
      ...node,
      id: String(node._id),
      parentId: node.parentId ? String(node.parentId) : null,
      children: [],
    });
  }

  let root = null;
  for (const item of map.values()) {
    if (item.parentId && map.has(item.parentId)) {
      map.get(item.parentId).children.push(item);
    } else if (!item.parentId) {
      root = item;
    }
  }

  return {
    root,
    nodes: Array.from(map.values()),
  };
}

export async function rewindToNode(sessionId, targetNodeId) {
  const node = await StateNode.findOne({ _id: targetNodeId, sessionId });
  if (!node) {
    const err = new Error("Target state node not found in this session");
    err.statusCode = 404;
    throw err;
  }

  await Session.findByIdAndUpdate(sessionId, {
    currentNodeId: node._id,
    status: "idle",
  });

  return node;
}