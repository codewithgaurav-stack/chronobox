export function computeLineDiff(beforeText = "", afterText = "") {
  const beforeLines = String(beforeText).split("\n");
  const afterLines = String(afterText).split("\n");
  const maxLen = Math.max(beforeLines.length, afterLines.length);
  const changes = [];

  for (let i = 0; i < maxLen; i++) {
    const prev = beforeLines[i];
    const next = afterLines[i];

    if (prev === next) continue;
    if (prev === undefined) {
      changes.push({ line: i + 1, type: "added", before: "", after: next });
    } else if (next === undefined) {
      changes.push({ line: i + 1, type: "removed", before: prev, after: "" });
    } else {
      changes.push({ line: i + 1, type: "modified", before: prev, after: next });
    }
  }

  return changes;
}

export function diffStateNodes(prevNode, nextNode) {
  return {
    fromNodeId: prevNode?._id ? String(prevNode._id) : null,
    toNodeId: nextNode?._id ? String(nextNode._id) : null,
    codeDiff: computeLineDiff(prevNode?.code || "", nextNode?.code || ""),
    stdoutDiff: computeLineDiff(
      prevNode?.executionResult?.stdout || "",
      nextNode?.executionResult?.stdout || ""
    ),
    stderrDiff: computeLineDiff(
      prevNode?.executionResult?.stderr || "",
      nextNode?.executionResult?.stderr || ""
    ),
  };
}