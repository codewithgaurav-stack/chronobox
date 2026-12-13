export default function SecurityBadge({
  connected,
  sessionStatus,
  selectedNode,
  rateLimit,
}) {
  const astSafe = selectedNode?.astResult?.safe ?? true;
  const violationsCount = selectedNode?.astResult?.violations?.length ?? 0;

  return (
    <div className="security-strip">
      <span className={`pill ${connected ? "pill-ok" : "pill-warn"}`}>
        WS: {connected ? "Live" : "Reconnecting"}
      </span>

      <span className="pill pill-neutral">
        Status: {sessionStatus || "idle"}
      </span>

      <span className={`pill ${astSafe ? "pill-ok" : "pill-danger"}`}>
        AST Guard: {astSafe ? "PASS" : `BLOCKED (${violationsCount})`}
      </span>

      {rateLimit && (
        <span className="pill pill-neutral">
          Tokens: {rateLimit.tokens}/{rateLimit.capacity}
        </span>
      )}
    </div>
  );
}