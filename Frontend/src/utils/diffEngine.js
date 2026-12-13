export function computeLineDiff(beforeCode = "", afterCode = "") {
  const beforeLines = String(beforeCode || "").split("\n");
  const afterLines = String(afterCode || "").split("\n");
  const maxLen = Math.max(beforeLines.length, afterLines.length);
  const diff = [];

  for (let i = 0; i < maxLen; i++) {
    const prev = beforeLines[i];
    const next = afterLines[i];

    if (prev === next) continue;

    if (prev === undefined && next !== undefined) {
      diff.push({
        line: i + 1,
        type: "added",
        before: "",
        after: next,
      });
    } else if (prev !== undefined && next === undefined) {
      diff.push({
        line: i + 1,
        type: "removed",
        before: prev,
        after: "",
      });
    } else {
      diff.push({
        line: i + 1,
        type: "modified",
        before: prev,
        after: next,
      });
    }
  }

  return diff;
}