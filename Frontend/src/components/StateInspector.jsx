import { computeLineDiff } from "../utils/diffEngine";

export default function StateInspector({ node, parentNode }) {
  if (!node) {
    return (
      <section className="panel inspector-panel">
        <div className="panel-header">
          <h2>State Inspector</h2>
        </div>
        <div className="empty-state">Select a state node to inspect code and execution.</div>
      </section>
    );
  }

  const rawDiff = computeLineDiff(
    String(parentNode?.code || ""),
    String(node.code || "")
  );
  const codeDiff = Array.isArray(rawDiff) ? rawDiff : [];
  const exec = node.executionResult || {};
  const violations = Array.isArray(node.astResult?.violations)
    ? node.astResult.violations
    : [];

  return (
    <section className="panel inspector-panel">
      <div className="panel-header">
        <h2>State Inspector</h2>
        <span className="muted">
          Phase: <strong>{node.phase || "unknown"}</strong> • Depth: {node.depth ?? 0}
        </span>
      </div>

      <div className="inspector-body">
        <div className="inspector-block">
          <div className="block-label">Agent Reasoning</div>
          <p className="thought-text">{node.thought || "(no reasoning recorded)"}</p>
        </div>

        {(exec.mode || typeof exec.durationMs === "number") && (
          <div className="inspector-block">
            <div className="block-label">Sandbox Telemetry</div>
            <div className="muted">
              {exec.mode && (
                <span>
                  Runtime: <strong>{exec.mode}</strong>
                </span>
              )}
              {exec.mode && typeof exec.durationMs === "number" && <span> • </span>}
              {typeof exec.durationMs === "number" && (
                <span>
                  Duration: <strong>{exec.durationMs} ms</strong>
                </span>
              )}
            </div>
          </div>
        )}

        {node.astResult && !node.astResult.safe && (
          <div className="inspector-block alert-block">
            <div className="block-label">AST Security Violations</div>
            <ul className="violation-list">
              {violations.length > 0 ? (
                violations.map((v, idx) => (
                  <li key={idx}>
                    <strong>[{v?.rule || "AST_RULE"}]</strong> Line {v?.line ?? "?"}:{" "}
                    {v?.message || "Security violation detected"}
                  </li>
                ))
              ) : (
                <li>
                  <strong>[AST_RULE]</strong> Execution blocked by static AST guard.
                </li>
              )}
            </ul>
          </div>
        )}

        <div className="inspector-block">
          <div className="block-label">Code Snapshot</div>
          <pre className="code-box">
            <code>{node.code || "// No code in this snapshot"}</code>
          </pre>
        </div>

        <div className="inspector-block">
          <div className="block-label">STDOUT</div>
          <pre className="io-box stdout-box">{exec.stdout || "(empty)"}</pre>
        </div>

        <div className="inspector-block">
          <div className="block-label">STDERR</div>
          <pre className="io-box stderr-box">{exec.stderr || "(none)"}</pre>
        </div>

        {codeDiff.length > 0 && (
          <div className="inspector-block">
            <div className="block-label">Code Diff vs Parent</div>
            <div className="diff-list">
              {codeDiff.map((d, i) => (
                <div key={i} className={`diff-row diff-${d?.type || "change"}`}>
                  <span>L{d?.line ?? i + 1}: </span>
                  <span>{d?.after ?? "(removed)"}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}