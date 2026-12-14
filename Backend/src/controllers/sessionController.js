import { Session } from "../models/Session.js";
import { AgentLog } from "../models/AgentLog.js";
import { createRootNode, appendChildNode } from "../stateTree/snapshotTree.js";
import { runAgentLoop } from "../agent/agentLoop.js";
import { sandboxRateLimiter } from "../sandbox/rateLimiter.js";
import { broadcastToSession } from "../sockets/terminalSocket.js";
import { scanCode } from "../ast/astScanner.js";
import { runInDockerSandbox } from "../sandbox/dockerManager.js";

export async function createSession(req, res, next) {
  try {
    const { prompt, maxRetries = 4 } = req.body;
    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      const err = new Error("Task prompt is required");
      err.statusCode = 400;
      throw err;
    }

    const session = await Session.create({
      prompt: prompt.trim(),
      maxRetries: Math.min(Math.max(Number(maxRetries) || 4, 1), 8),
    });

    const rootNode = await createRootNode(session._id, session.prompt);
    session.rootNodeId = rootNode._id;
    session.currentNodeId = rootNode._id;
    await session.save();

    res.status(201).json({
      success: true,
      session: session.toObject(),
      rootNode,
    });
  } catch (err) {
    next(err);
  }
}

export async function getSession(req, res, next) {
  try {
    const session = await Session.findById(req.params.sessionId).lean();
    if (!session) {
      const err = new Error("Session not found");
      err.statusCode = 404;
      throw err;
    }

    const logs = await AgentLog.find({ sessionId: session._id })
      .sort({ createdAt: 1 })
      .lean();

    res.json({
      success: true,
      session,
      logs,
      rateLimit: sandboxRateLimiter.getStatus(String(session._id)),
    });
  } catch (err) {
    next(err);
  }
}

export async function startAgentRun(req, res, next) {
  try {
    const session = await Session.findById(req.params.sessionId);
    if (!session) {
      const err = new Error("Session not found");
      err.statusCode = 404;
      throw err;
    }

    // Run asynchronously so HTTP responds immediately while WS streams live progress
    runAgentLoop(session._id, (event) => {
      broadcastToSession(session._id, event);
    }).catch((err) => {
      console.error("Background agent run failed:", err.message);
    });

    res.status(202).json({
      success: true,
      message: "Agent execution started",
      sessionId: session._id,
    });
  } catch (err) {
    next(err);
  }
}

export async function runCustomSandboxCode(req, res, next) {
  try {
    const { sessionId } = req.params;
    const { code, thought = "Manual preset / sandbox execution" } = req.body;

    if (!code || typeof code !== "string" || !code.trim()) {
      const err = new Error("Code is required");
      err.statusCode = 400;
      throw err;
    }

    const session = await Session.findById(sessionId);
    if (!session) {
      const err = new Error("Session not found");
      err.statusCode = 404;
      throw err;
    }

    const rateStatus = sandboxRateLimiter.consume(String(sessionId), 1);
    if (!rateStatus.allowed) {
      const err = new Error(
        `Rate limit exceeded. Retry after ${rateStatus.retryAfterMs}ms`
      );
      err.statusCode = 429;
      throw err;
    }

    const parentNodeId = session.currentNodeId || session.rootNodeId;
    const astResult = scanCode(code);

    if (!astResult.safe) {
      const blockedNode = await appendChildNode({
        sessionId,
        parentId: parentNodeId,
        phase: "blocked",
        code,
        thought,
        astResult,
        executionResult: {
          ok: false,
          exitCode: 1,
          timedOut: false,
          stdout: "",
          stderr: astResult.violations
            .map((v) => `[${v.rule}] Line ${v.line}: ${v.message}`)
            .join("\n"),
        },
      });

      session.currentNodeId = blockedNode._id;
      await session.save();

      const msg = `AST BLOCKED code: ${astResult.violations
        .map((v) => v.message)
        .join("; ")}`;
      await AgentLog.create({
        sessionId,
        nodeId: blockedNode._id,
        level: "ast",
        message: msg,
      });

      broadcastToSession(sessionId, {
        type: "log",
        sessionId: String(sessionId),
        nodeId: String(blockedNode._id),
        level: "ast",
        message: msg,
        createdAt: new Date().toISOString(),
      });
      broadcastToSession(sessionId, {
        type: "node_created",
        sessionId: String(sessionId),
        node: blockedNode,
      });

      return res.status(200).json({
        success: true,
        blocked: true,
        node: blockedNode,
        rateLimit: sandboxRateLimiter.getStatus(String(sessionId)),
      });
    }

    const execNode = await appendChildNode({
      sessionId,
      parentId: parentNodeId,
      phase: "execute",
      code,
      thought,
      astResult,
    });

    const execResult = await runInDockerSandbox(code, {
      onStdout: (chunk) => {
        broadcastToSession(sessionId, {
          type: "stream",
          sessionId: String(sessionId),
          nodeId: String(execNode._id),
          stream: "stdout",
          chunk,
        });
      },
      onStderr: (chunk) => {
        broadcastToSession(sessionId, {
          type: "stream",
          sessionId: String(sessionId),
          nodeId: String(execNode._id),
          stream: "stderr",
          chunk,
        });
      },
    });

    execNode.executionResult = execResult;
    execNode.phase = execResult.ok ? "observe" : "fix";
    await execNode.save();

    session.currentNodeId = execNode._id;
    await session.save();

    if (execResult.stdout) {
      await AgentLog.create({
        sessionId,
        nodeId: execNode._id,
        level: "stdout",
        message: execResult.stdout,
      });
      broadcastToSession(sessionId, {
        type: "log",
        sessionId: String(sessionId),
        nodeId: String(execNode._id),
        level: "stdout",
        message: execResult.stdout,
        createdAt: new Date().toISOString(),
      });
    }

    if (execResult.stderr) {
      await AgentLog.create({
        sessionId,
        nodeId: execNode._id,
        level: "stderr",
        message: execResult.stderr,
      });
      broadcastToSession(sessionId, {
        type: "log",
        sessionId: String(sessionId),
        nodeId: String(execNode._id),
        level: "stderr",
        message: execResult.stderr,
        createdAt: new Date().toISOString(),
      });
    }

    broadcastToSession(sessionId, {
      type: "node_created",
      sessionId: String(sessionId),
      node: execNode,
    });

    res.status(200).json({
      success: true,
      blocked: false,
      node: execNode,
      rateLimit: sandboxRateLimiter.getStatus(String(sessionId)),
    });
  } catch (err) {
    next(err);
  }
}