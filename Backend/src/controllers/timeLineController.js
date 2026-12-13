import { StateNode } from "../models/StateNode.js";
import { AgentLog } from "../models/AgentLog.js";
import { getTreeBySession, rewindToNode } from "../stateTree/snapshotTree.js";
import { diffStateNodes } from "../stateTree/diffEngine.js";
import { broadcastToSession } from "../sockets/terminalSocket.js";

export async function getTimelineTree(req, res, next) {
  try {
    const { sessionId } = req.params;
    const tree = await getTreeBySession(sessionId);
    res.json({
      success: true,
      ...tree,
    });
  } catch (err) {
    next(err);
  }
}

export async function timeTravelRewind(req, res, next) {
  try {
    const { sessionId, nodeId } = req.params;
    const targetNode = await rewindToNode(sessionId, nodeId);

    await AgentLog.create({
      sessionId,
      nodeId: targetNode._id,
      level: "info",
      message: `Time-traveled back to node ${targetNode._id} (phase: ${targetNode.phase}, depth: ${targetNode.depth})`,
    });

    broadcastToSession(sessionId, {
      type: "rewind",
      sessionId: String(sessionId),
      currentNodeId: String(targetNode._id),
      node: targetNode,
    });

    res.json({
      success: true,
      currentNode: targetNode,
    });
  } catch (err) {
    next(err);
  }
}

export async function getNodeDiff(req, res, next) {
  try {
    const { fromNodeId, toNodeId } = req.query;
    const [fromNode, toNode] = await Promise.all([
      fromNodeId ? StateNode.findById(fromNodeId).lean() : null,
      toNodeId ? StateNode.findById(toNodeId).lean() : null,
    ]);

    res.json({
      success: true,
      diff: diffStateNodes(fromNode, toNode),
    });
  } catch (err) {
    next(err);
  }
}