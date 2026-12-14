export default function SecurityBadge({
  connected,
  sessionStatus,
  selectedNode,
  rateLimit,
}) {
  const astSafe = selectedNode?.astResult?.safe ?? true;
  const rawViolationsCount = Array.isArray(selectedNode?.astResult?.violations)
    ? selectedNode.astResult.violations.length
    : 0;
  const violationsCount = astSafe ? 0 : Math.max(1, rawViolationsCount);

  const hasValidRateLimit =
    rateLimit &&
    typeof rateLimit.tokens === "number" &&
    Number.isFinite(rateLimit.tokens) &&
    typeof rateLimit.capacity === "number" &&
    Number.isFinite(rateLimit.capacity);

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

      {hasValidRateLimit && (
        <span className="pill pill-neutral">
          Tokens: {rateLimit.tokens}/{rateLimit.capacity}
        </span>
      )}
    </div>
  );
}