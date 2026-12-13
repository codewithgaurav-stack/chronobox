export const BLOCKED_MODULES = new Set([
  "child_process",
  "node:child_process",
  "fs",
  "node:fs",
  "fs/promises",
  "node:fs/promises",
  "net",
  "node:net",
  "dgram",
  "node:dgram",
  "tls",
  "node:tls",
  "cluster",
  "node:cluster",
  "worker_threads",
  "node:worker_threads",
  "vm",
  "node:vm",
]);

export const BLOCKED_GLOBALS = new Set([
  "eval",
  "Function",
  "process",
  "global",
  "globalThis",
]);

export const BLOCKED_MEMBER_CALLS = new Set([
  "constructor",
  "__proto__",
  "prototype",
]);