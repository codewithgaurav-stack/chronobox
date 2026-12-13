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
    setFlatNodes(data.nodes || []);
    return data;
  }, []);

  const refreshSession = useCallback(async (sid) => {
    if (!sid) return;
    const data = await fetchSessionDetails(sid);
    setSession(data.session);
    setLogs(data.logs || []);
    setRateLimit(data.rateLimit || null);
    if (data.session?.status !== "running") {
      setIsRunning(false);
    }
  }, []);

  const handleWsEvent = useCallback(
    async (event) => {
      if (!session?._id || event.sessionId !== String(session._id)) return;

      if (event.type === "log") {
        setLogs((prev) => [...prev, event]);
      } else if (event.type === "stream") {
        setLiveChunks((prev) => [...prev, event]);
      } else if (event.type === "node_created") {
        await refreshTree(session._id);
        if (event.node?._id) {
          setSelectedNodeId(String(event.node._id));
        }
      } else if (event.type === "session_status") {
        setSession((prev) => (prev ? { ...prev, status: event.status } : prev));
        setIsRunning(event.status === "running");
        await refreshSession(session._id);
      } else if (event.type === "rewind") {
        await refreshTree(session._id);
        await refreshSession(session._id);
        setSelectedNodeId(String(event.currentNodeId));
      }
    },
    [session?._id, refreshTree, refreshSession]
  );

  const { connected } = useTerminalSocket(session?._id, handleWsEvent);

  useEffect(() => {
    const node = flatNodes.find((n) => String(n._id || n.id) === String(selectedNodeId));
    if (!session?._id || !node) {
      setDiff(null);
      return;
    }

    fetchNodeDiff(session._id, node.parentId || "", node._id || node.id)
      .then((res) => setDiff(res.diff))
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
        setSelectedNodeId(String(created.rootNode._id));
        await refreshTree(activeSession._id);
      }

      await triggerAgentRun(activeSession._id);
      await refreshSession(activeSession._id);
    } catch (err) {
      setErrorBanner(err.message);
      setIsRunning(false);
    }
  }

  async function handleRunPreset(preset) {
    setErrorBanner("");
    try {
      let activeSession = session;
      if (!activeSession?._id) {
        const created = await createSandboxSession(preset.label, 4);
        activeSession = created.session;
        setSession(activeSession);
        setLogs([]);
        setSelectedNodeId(String(created.rootNode._id));
      }

      const res = await runCustomCode(activeSession._id, preset.code, preset.thought);
      if (res.rateLimit) setRateLimit(res.rateLimit);
      await refreshTree(activeSession._id);
      await refreshSession(activeSession._id);
      if (res.node?._id) {
        setSelectedNodeId(String(res.node._id));
      }
    } catch (err) {
      setErrorBanner(err.message);
    }
  }

  async function handleRewindNode(nodeId) {
    if (!session?._id || isRunning) return;
    setErrorBanner("");
    try {
      await rewindToStateNode(session._id, nodeId);
      setSelectedNodeId(String(nodeId));
      await refreshTree(session._id);
      await refreshSession(session._id);
    } catch (err) {
      setErrorBanner(err.message);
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
    flatNodes.find((n) => String(n._id || n.id) === String(selectedNodeId)) || null;

  return (
    <div className="workspace">
      <header className="topbar">
        <div className="brand-left">
          <img
            src="/logo.webp"
            alt="ChronoBox logo"
            className="brand-logo"
          />
          <div>
            <h1>ChronoBox</h1>
            <p className="subtitle">Autonomous AI Agent Sandbox • AST Guard • Time-Travel Tree</p>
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
          selectedNodeId={selectedNodeId}
          currentNodeId={session?.currentNodeId}
          onSelectNode={(n) => setSelectedNodeId(String(n._id || n.id))}
          onRewindNode={handleRewindNode}
          isRunning={isRunning}
        />

        <StateInspector node={selectedNode} diff={diff} />

        <LiveTerminal logs={logs} liveChunks={liveChunks} />
      </main>
    </div>
  );
}