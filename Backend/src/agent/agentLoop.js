import { Session } from "../models/Session.js";
import { AgentLog } from "../models/AgentLog.js";
import { scanCode } from "../ast/astScanner.js";
import { sandboxRateLimiter } from "../sandbox/rateLimiter.js";
import { runInDockerSandbox } from "../sandbox/dockerManager.js";
import { appendChildNode } from "../stateTree/snapshotTree.js";
import { generateNextAction } from "./llmClient.js";
import { parseAgentAction } from "./toolSchemas.js";

async function recordLog(sessionId, nodeId, level, message, onEvent) {
  let doc = null;
  try {
    doc = await AgentLog.create({ sessionId, nodeId, level, message });
  } catch (err) {
    console.error("Failed to persist AgentLog:", err.message);
  }

  if (typeof onEvent === "function") {
    onEvent({
      type: "log",
      sessionId: String(sessionId),
      nodeId: nodeId ? String(nodeId) : null,
      level,
      message,
      createdAt: doc?.createdAt || new Date(),
    });
  }
  return doc;
}

export async function runAgentLoop(sessionId, onEvent = null) {
  const session = await Session.findById(sessionId);
  if (!session) {
    throw new Error("Session not found");
  }

  await Session.findByIdAndUpdate(sessionId, { status: "running" });
  const history = [];
  let parentNodeId = session.currentNodeId || session.rootNodeId;
  const maxSteps = session.maxRetries || 4;

  try {
    for (let attempt = 0; attempt < maxSteps; attempt++) {
      const phase = attempt === 0 ? "plan" : "fix";
      await recordLog(
        sessionId,
        parentNodeId,
        "info",
        `Step ${attempt + 1}/${maxSteps} (${phase}) — requesting next agent action...`,
        onEvent
      );

      const rawAction = await generateNextAction({
        prompt: session.prompt,
        history,
        attempt,
      });

      const action = parseAgentAction(rawAction);

      if (action.thought) {
        await recordLog(sessionId, parentNodeId, "thought", action.thought, onEvent);
      }

      if (action.tool === "finish") {
        const doneNode = await appendChildNode({
          sessionId,
          parentId: parentNodeId,
          phase: "observe",
          code: "",
          thought: action.summary || action.thought || "Finished",
          executionResult: {
            ok: true,
            exitCode: 0,
            timedOut: false,
            stdout: action.summary || "",
            stderr: "",
          },
        });
        parentNodeId = doneNode._id;

        await recordLog(
          sessionId,
          doneNode._id,
          "info",
          `Completed: ${action.summary || "Task finished"}`,
          onEvent
        );
        await Session.findByIdAndUpdate(sessionId, {
          status: "completed",
          currentNodeId: doneNode._id,
        });
        if (typeof onEvent === "function") {
          onEvent({ type: "node_created", sessionId: String(sessionId), node: doneNode });
          onEvent({ type: "session_status", sessionId: String(sessionId), status: "completed" });
        }
        return doneNode;
      }

      if (action.tool !== "run_code" || typeof action.code !== "string") {
        throw new Error(`Unsupported tool action: ${action.tool}`);
      }

      // 1. Pre-execution AST static security check
      const astResult = scanCode(action.code);
      if (!astResult.safe) {
        const blockedNode = await appendChildNode({
          sessionId,
          parentId: parentNodeId,
          phase: "blocked",
          code: action.code,
          thought: action.thought,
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
        parentNodeId = blockedNode._id;
        history.push(blockedNode);

        await recordLog(
          sessionId,
          blockedNode._id,
          "ast",
          `AST BLOCKED code: ${astResult.violations.map((v) => v.message).join("; ")}`,
          onEvent
        );
        if (typeof onEvent === "function") {
          onEvent({ type: "node_created", sessionId: String(sessionId), node: blockedNode });
        }
        continue;
      }

      // 2. Token Bucket rate limit check
      const rateStatus = sandboxRateLimiter.consume(String(sessionId), 1);
      if (!rateStatus.allowed) {
        const waitMs = Math.min(Number(rateStatus.retryAfterMs) || 1000, 2000);
        await recordLog(
          sessionId,
          parentNodeId,
          "warn",
          `Rate limit reached. Waiting ${waitMs}ms before retry...`,
          onEvent
        );
        await new Promise((r) => setTimeout(r, waitMs));
        continue;
      }

      // 3. Execute inside isolated Docker container
      const execNode = await appendChildNode({
        sessionId,
        parentId: parentNodeId,
        phase: "execute",
        code: action.code,
        thought: action.thought,
        astResult,
      });

      await recordLog(
        sessionId,
        execNode._id,
        "info",
        "Executing code in isolated Docker container...",
        onEvent
      );

      const execResult = await runInDockerSandbox(action.code, {
        onStdout: (chunk) => {
          if (typeof onEvent === "function") {
            onEvent({
              type: "stream",
              sessionId: String(sessionId),
              nodeId: String(execNode._id),
              stream: "stdout",
              chunk,
            });
          }
        },
        onStderr: (chunk) => {
          if (typeof onEvent === "function") {
            onEvent({
              type: "stream",
              sessionId: String(sessionId),
              nodeId: String(execNode._id),
              stream: "stderr",
              chunk,
            });
          }
        },
      });

      execNode.executionResult = execResult;
      execNode.phase = execResult.ok ? "observe" : "fix";
      await execNode.save();

      parentNodeId = execNode._id;
      history.push(execNode);

      if (execResult.stdout) {
        await recordLog(sessionId, execNode._id, "stdout", execResult.stdout, onEvent);
      }
      if (execResult.stderr) {
        await recordLog(sessionId, execNode._id, "stderr", execResult.stderr, onEvent);
      }
      if (typeof onEvent === "function") {
        onEvent({ type: "node_created", sessionId: String(sessionId), node: execNode });
      }

      // If execution succeeded cleanly, finish the loop
      if (execResult.ok) {
        await Session.findByIdAndUpdate(sessionId, {
          status: "completed",
          currentNodeId: execNode._id,
        });
        if (typeof onEvent === "function") {
          onEvent({ type: "session_status", sessionId: String(sessionId), status: "completed" });
        }
        return execNode;
      }
    }

    await Session.findByIdAndUpdate(sessionId, {
      status: "failed",
      currentNodeId: parentNodeId,
    });
    await recordLog(
      sessionId,
      parentNodeId,
      "error",
      `Max steps (${maxSteps}) reached without clean completion.`,
      onEvent
    );
    if (typeof onEvent === "function") {
      onEvent({ type: "session_status", sessionId: String(sessionId), status: "failed" });
    }
    return null;
  } catch (err) {
    await Session.findByIdAndUpdate(sessionId, { status: "failed" });
    await recordLog(sessionId, parentNodeId, "error", `Agent loop error: ${err.message}`, onEvent);
    if (typeof onEvent === "function") {
      onEvent({ type: "session_status", sessionId: String(sessionId), status: "failed" });
    }
    throw err;
  }
}