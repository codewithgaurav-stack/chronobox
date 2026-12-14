const RAW_API_BASE =
  import.meta.env.VITE_API_URL || "https://chronobox-backend.onrender.com";
const API_BASE = RAW_API_BASE.replace(/\/+$/, "");

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });

  const rawText = await res.text();
  let data = null;
  if (rawText) {
    try {
      data = JSON.parse(rawText);
    } catch {
      data = null;
    }
  }

  if (!res.ok || data?.success === false) {
    throw new Error(
      data?.message || rawText || `Request failed (${res.status})`
    );
  }

  return data ?? {};
}

export function createSandboxSession(prompt, maxRetries = 4) {
  return request("/api/sessions", {
    method: "POST",
    body: JSON.stringify({ prompt, maxRetries }),
  });
}

export function fetchSessionDetails(sessionId) {
  return request(`/api/sessions/${sessionId}`);
}

export function triggerAgentRun(sessionId) {
  return request(`/api/sessions/${sessionId}/run`, {
    method: "POST",
  });
}

export function runCustomCode(sessionId, code, thought = "Preset test") {
  return request(`/api/sessions/${sessionId}/run-code`, {
    method: "POST",
    body: JSON.stringify({ code, thought }),
  });
}

export function fetchTimelineTree(sessionId) {
  return request(`/api/timeline/${sessionId}/tree`);
}

export function rewindToStateNode(sessionId, nodeId) {
  return request(`/api/timeline/${sessionId}/rewind/${nodeId}`, {
    method: "POST",
  });
}

export function fetchNodeDiff(sessionId, fromNodeId, toNodeId) {
  const params = new URLSearchParams();
  if (fromNodeId) params.set("fromNodeId", fromNodeId);
  if (toNodeId) params.set("toNodeId", toNodeId);
  return request(`/api/timeline/${sessionId}/diff?${params.toString()}`);
}