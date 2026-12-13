import { useEffect, useRef, useState } from "react";

const FILTERS = ["all", "stdout", "stderr", "ast", "info"];

export default function LiveTerminal({ logs = [] }) {
  const bottomRef = useRef(null);
  const [filter, setFilter] = useState("all");
  const [clearedAtCount, setClearedAtCount] = useState(0);

  const activeLogs = logs.slice(clearedAtCount);
  const filteredLogs =
    filter === "all"
      ? activeLogs
      : activeLogs.filter((entry) => (entry.level || "info") === filter);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [filteredLogs.length]);

  function handleClear() {
    setClearedAtCount(logs.length);
  }

  return (
    <section className="panel terminal-panel">
      <div className="panel-header">
        <h2>Live Terminal & Agent Trace</h2>
        <div className="terminal-controls">
          <span className="muted">{filteredLogs.length} events</span>
          <button type="button" className="btn-tiny" onClick={handleClear}>
            Clear
          </button>
        </div>
      </div>

      <div className="terminal-filters">
        {FILTERS.map((lvl) => (
          <button
            key={lvl}
            type="button"
            className={`filter-pill ${filter === lvl ? "active" : ""}`}
            onClick={() => setFilter(lvl)}
          >
            {lvl.toUpperCase()}
          </button>
        ))}
      </div>

      <div className="terminal-output">
        {filteredLogs.length === 0 ? (
          <div className="empty-state">
            No matching events in current view. Run a task or change filter.
          </div>
        ) : (
          filteredLogs.map((entry, idx) => (
            <div key={entry._id || idx} className={`log-line log-${entry.level || "info"}`}>
              <span className="log-level">[{(entry.level || "info").toUpperCase()}]</span>{" "}
              <span className="log-msg">{entry.message}</span>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>
    </section>
  );
}