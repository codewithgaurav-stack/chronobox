# ChronoBox

Autonomous AI Agent Sandbox with Pre-Execution AST Security Filtering, Token Bucket Rate Limiting, and Time-Travel State Tree Debugging.

## Core Architecture
- **Backend (Node.js, Express, MongoDB, WebSockets):**
  - **AST Security Guard (`src/ast/`):** Parses JavaScript with `acorn` and traverses the AST before execution to block risky modules (`child_process`, `fs`, `net`, `vm`, etc.), dangerous globals (`eval`, `Function`, `process`), prototype/constructor access, and unbounded loops (`while(true)`, `for(;;)`).
  - **Sandbox & Rate Limiter (`src/sandbox/`):** Enforces per-session Token Bucket rate limits and executes code in isolated Docker containers (`--network=none`, `--read-only`, `--memory`, `--cpus`) with an automatic local Node fallback when Docker isn't running.
  - **N-ary State Tree & Diff Engine (`src/stateTree/`):** Persists execution snapshots (`StateNode`) in MongoDB with `parentId` and `childrenIds` for time-travel rewinding, branching, and line-by-line diffs.
  - **Agent Loop & Live Stream (`src/agent/`, `src/sockets/`):** Runs an iterative `Plan -> Execute -> Observe -> Fix` loop with structured JSON actions and streams real-time logs/output over WebSockets.
- **Frontend (React + Vite):**
  - Interactive **Time-Travel State Tree**, **State Inspector** (code, AST violations, stdout/stderr, parent diff), **Live Terminal**, and **AST/Sandbox Presets**.

## Setup & Run
1. **Backend:**
   ```bash
   cd Backend
   npm install
   copy .env.example .env
   npm run dev