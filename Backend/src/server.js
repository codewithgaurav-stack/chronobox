import http from "node:http";
import app from "./app.js";
import { env } from "./config/env.js";
import { connectDB } from "./config/db.js";
import { attachTerminalSocket } from "./sockets/terminalSocket.js";

const PORT = Number(env.port || process.env.PORT || 5000);

const startServer = async () => {
  try {
    await connectDB();

    const server = http.createServer(app);
    attachTerminalSocket(server);

    server.listen(PORT, () => {
      console.log(`ChronoBox backend listening on port ${PORT}`);
    });
  } catch (error) {
    console.error("Failed to start ChronoBox server:", error);
    process.exit(1);
  }
};

startServer();