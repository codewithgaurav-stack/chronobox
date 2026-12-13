import http from "http";
import app from "./app.js";
import { connectDB } from "./config/db.js";
import { env } from "./config/env.js";
import { attachTerminalSocket } from "./sockets/terminalSocket.js";

async function startServer() {
  await connectDB();

  const server = http.createServer(app);
  attachTerminalSocket(server);

  server.listen(env.port, () => {
    console.log(`ChronoBox server running on http://localhost:${env.port}`);
  });
}

startServer();