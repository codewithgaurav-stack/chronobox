import { useCallback, useEffect, useState } from "react";
import PromptBar from "../components/PromptBar";
import SecurityBadge from "../components/SecurityBadge";
import LiveTerminal from "../components/LiveTerminal";
import ExecutionTree from "../components/ExecutionTree";
import StateInspector from "../components/StateInspector";
import {
  createSandboxSession,
  fetchNodeDiff,
  fetchSessionDetails,
  fetchTimelineTree,
  rewindToStateNode,
  runCustomCode,
  triggerAgentRun,
} from "../api/sandboxApi";
import { useTerminalSocket } from "../hooks/useTerminalSocket";

export default function SandboxWorkspace() {
  const [session, setSession] = useState(null);
  const [logs, setLogs] = useState([]);
  const [liveChunks, setLiveChunks] = useState([]);
  const [treeRoot, setTreeRoot] = useState(null);
  const [flatNodes, setFlatNodes] = useState([]);
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [diff, setDiff] = useState(null);
  const [rateLimit, setRateLimit] = useState(null);
  const [isRunning, setIsRunning] = useState(false);
  const [errorBanner, setErrorBanner] = useState("");

  const refreshTree = useCallback(async (sid) => {
    if (!sid) return;
    const data = await fetchTimelineTree(sid);
    setTreeRoot(data.root || null);
    setFlatNodes(Array.isArray(data.nodes) ? data.nodes : []);
    return data;
  }, []);

  const refreshSession = useCallback(async (sid) => {
    if (!sid) return;
    const data = await fetchSessionDetails(sid);
    setSession(data.session || null);
    setLogs(Array.isArray(data.logs) ? data.logs : []);
    setRateLimit(data.rateLimit || null);
    if (data.session?.status !== "running") {
      setIsRunning(false);
    }
  }, []);

  const handleWsEvent = useCallback(
    async (event) => {
      if (!session?._id || !event || event.sessionId !== String(session._id)) return;

      if (event.type === "log") {
        setLogs((prev) => [...prev, event]);
      } else if (event.type === "stream") {
        setLiveChunks((prev) => [...prev, event]);
      } else if (event.type === "node_created") {
        await refreshTree(session._id);
        const createdId = event.node?._id || event.node?.id;
        if (createdId) {
          setSelectedNodeId(String(createdId));
        }
      } else if (event.type === "session_status") {
        setSession((prev) => (prev ? { ...prev, status: event.status } : prev));
        setIsRunning(event.status === "running");
        await refreshSession(session._id);
      } else if (event.type === "rewind") {
        await refreshTree(session._id);
        await refreshSession(session._id);
        const targetId = event.currentNodeId || event.nodeId;
        if (targetId) {
          setSelectedNodeId(String(targetId));
        }
      }
    },
    [session?._id, refreshTree, refreshSession]
  );

  const { connected } = useTerminalSocket(session?._id, handleWsEvent);

  useEffect(() => {
    const node = flatNodes.find(
      (n) => String(n._id || n.id) === String(selectedNodeId)
    );
    if (!session?._id || !node) {
      setDiff(null);
      return;
    }

    fetchNodeDiff(session._id, node.parentId || "", node._id || node.id)
      .then((res) => setDiff(res?.diff ?? null))
      .catch(() => setDiff(null));
  }, [session?._id, selectedNodeId, flatNodes]);

  async function handleStartTask(prompt, maxRetries) {
    setErrorBanner("");
    setIsRunning(true);
    setLiveChunks([]);

    try {
      let activeSession = session;
      if (!activeSession?._id || activeSession.prompt !== prompt) {
        const created = await createSandboxSession(prompt, maxRetries);
        activeSession = created.session;
        setSession(activeSession);
        setLogs([]);
        const rootId = created.rootNode?._id || created.rootNode?.id;
        if (rootId) {
          setSelectedNodeId(String(rootId));
        }
        await refreshTree(activeSession._id);
      }

      await triggerAgentRun(activeSession._id);
      await refreshSession(activeSession._id);
    } catch (err) {
      setErrorBanner(err?.message || "Failed to run agent task");
      setIsRunning(false);
    }
  }

  async function handleRunPreset(preset) {
    if (isRunning) return;
    setErrorBanner("");
    setIsRunning(true);

    try {
      let activeSession = session;
      if (!activeSession?._id) {
        const created = await createSandboxSession(preset.label, 4);
        activeSession = created.session;
        setSession(activeSession);
        setLogs([]);
        const rootId = created.rootNode?._id || created.rootNode?.id;
        if (rootId) {
          setSelectedNodeId(String(rootId));
        }
      }

      const res = await runCustomCode(
        activeSession._id,
        preset.code,
        preset.thought
      );
      if (res?.rateLimit) setRateLimit(res.rateLimit);
      await refreshTree(activeSession._id);
      await refreshSession(activeSession._id);
      const nextNodeId = res?.node?._id || res?.node?.id;
      if (nextNodeId) {
        setSelectedNodeId(String(nextNodeId));
      }
    } catch (err) {
      setErrorBanner(err?.message || "Failed to execute preset");
    } finally {
      setIsRunning(false);
    }
  }

  async function handleRewindNode(nodeId) {
    if (!session?._id || isRunning || !nodeId) return;
    setErrorBanner("");
    try {
      await rewindToStateNode(session._id, nodeId);
      setSelectedNodeId(String(nodeId));
      await refreshTree(session._id);
      await refreshSession(session._id);
    } catch (err) {
      setErrorBanner(err?.message || "Failed to rewind to node");
    }
  }

  function handleResetSession() {
    setSession(null);
    setLogs([]);
    setLiveChunks([]);
    setTreeRoot(null);
    setFlatNodes([]);
    setSelectedNodeId(null);
    setDiff(null);
    setRateLimit(null);
    setErrorBanner("");
    setIsRunning(false);
  }

  const selectedNode =
    flatNodes.find((n) => String(n._id || n.id) === String(selectedNodeId)) ||
    null;

  const parentNode = selectedNode?.parentId
    ? flatNodes.find(
        (n) => String(n._id || n.id) === String(selectedNode.parentId)
      ) || null
    : null;

  return (
    <div className="workspace">
      <header className="topbar">
        <div className="brand-left">
          <img src="/logo.webp" alt="ChronoBox logo" className="brand-logo" />
          <div>
            <h1>ChronoBox</h1>
            <p className="subtitle">
              Autonomous AI Agent Sandbox • AST Guard • Time-Travel Tree
            </p>
          </div>
        </div>

        <SecurityBadge
          connected={connected}
          sessionStatus={session?.status}
          selectedNode={selectedNode}
          rateLimit={rateLimit}
        />
      </header>

      <PromptBar
        onStartTask={handleStartTask}
        onRunPreset={handleRunPreset}
        onResetSession={handleResetSession}
        isRunning={isRunning}
        sessionStatus={session?.status}
      />

      {errorBanner && <div className="error-banner">{errorBanner}</div>}

      <main className="grid-main">
        <ExecutionTree
          treeRoot={treeRoot}
          nodes={flatNodes}
          selectedNodeId={selectedNodeId}
          currentNodeId={session?.currentNodeId}
          onSelectNode={(n) => setSelectedNodeId(String(n._id || n.id))}
          onRewindNode={handleRewindNode}
          isRunning={isRunning}
        />

        <StateInspector node={selectedNode} parentNode={parentNode} diff={diff} />

        <LiveTerminal logs={logs} liveChunks={liveChunks} />
      </main>
    </div>
  );
}