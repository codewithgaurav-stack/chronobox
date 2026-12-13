# ChronoBox

**Live Frontend:** [https://chronobox-frontend.onrender.com](https://chronobox-frontend.onrender.com)  
**Repository:** [https://github.com/codewithgaurav-stack/chronobox](https://github.com/codewithgaurav-stack/chronobox)

ChronoBox is a full-stack autonomous AI agent execution sandbox built with **Node.js, Express, MongoDB, React (Vite), and WebSockets**. It runs an iterative `Plan -> Execute -> Observe -> Fix` agent workflow with pre-execution AST security checks, Token Bucket rate limiting, isolated sandbox execution, an N-ary time-travel debugging tree with branching and diffs, and real-time terminal streaming.

## Key Features

- **Pre-Execution AST Security Guard:** Parses generated JavaScript code into an Abstract Syntax Tree (`acorn`) before execution to detect and block unsafe modules (`child_process`, `fs`, `net`, `vm`, etc.), dangerous globals (`eval`, `Function`, `process`), and unbounded loops (`while(true)`, `for(;;)`).
- **Token Bucket Rate Limiting:** Enforces per-session token consumption and refill limits to prevent runaway executions or abuse.
- **Sandboxed Execution (Docker + Local Fallback):** Runs approved code with timeout, memory, and CPU limits in isolated Docker containers (`--network=none`, `--read-only`, `--memory`, `--cpus`), with an automatic restricted local Node subprocess fallback when Docker is unavailable, while tracking runtime mode and execution duration.
- **N-ary Time-Travel State Tree & Diff Engine:** Persists execution snapshots in MongoDB using parent-child relationships (`parentId` and `childrenIds`), highlights the active branch path, supports rewinding (`Rewind Here`) to branch off new runs, and computes line-by-line code diffs against parent nodes.
- **Live WebSocket Terminal, Inspector & Presets:** Streams agent thoughts, AST violations, and `stdout`/`stderr` in real time with log-level filters, a clear-view control, 1-click AST/sandbox presets, and a detailed state inspector.

## Tech Stack

- **Backend:** Node.js, Express, MongoDB & Mongoose, WebSockets (`ws`), `acorn`, optional Gemini AI client
- **Frontend:** React, Vite, Custom Dark Workspace CSS
- **Deployment:** Render (Backend Web Service + Frontend Static Site)

## Project Structure

```text
ChronoBox/
├── Backend/
│   └── src/
│       ├── agent/
│       ├── ast/
│       ├── controllers/
│       ├── models/
│       ├── routes/
│       ├── sandbox/
│       ├── sockets/
│       └── stateTree/
└── Frontend/
    ├── public/
    └── src/
        ├── api/
        ├── components/
        ├── hooks/
        ├── pages/
        └── utils/
