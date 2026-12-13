import { WebSocketServer } from "ws";

const CLIENT_URL = (
  process.env.CLIENT_URL || "https://chronobox-frontend.onrender.com"
).replace(/\/$/, "");

const sessionSubscribers = new Map(); // sessionId -> Set<WebSocket>

function subscribeClient(ws, sessionId) {
  if (!sessionId) return;
  const key = String(sessionId);
  if (!sessionSubscribers.has(key)) {
    sessionSubscribers.set(key, new Set());
  }
  sessionSubscribers.get(key).add(ws);
  ws.subscribedSessions.add(key);
}

function unsubscribeClient(ws) {
  for (const sessionId of ws.subscribedSessions) {
    const set = sessionSubscribers.get(sessionId);
    if (set) {
      set.delete(ws);
      if (set.size === 0) {
        sessionSubscribers.delete(sessionId);
      }
    }
  }
  ws.subscribedSessions.clear();
}

export function attachTerminalSocket(httpServer) {
  const wss = new WebSocketServer({ server: httpServer });

  wss.on("connection", (ws, req) => {
    ws.subscribedSessions = new Set();

    try {
      const url = new URL(req.url || "/", CLIENT_URL);
      const initialSessionId = url.searchParams.get("sessionId");
      if (initialSessionId) {
        subscribeClient(ws, initialSessionId);
      }
    } catch {
      // Ignore malformed query string
    }

    ws.send(
      JSON.stringify({
        type: "connected",
        message: "ChronoBox live terminal socket connected",
      })
    );

    ws.on("message", (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.type === "subscribe" && msg.sessionId) {
          subscribeClient(ws, msg.sessionId);
          ws.send(JSON.stringify({ type: "subscribed", sessionId: String(msg.sessionId) }));
        }
      } catch {
        ws.send(JSON.stringify({ type: "error", message: "Invalid WS JSON payload" }));
      }
    });

    ws.on("close", () => {
      unsubscribeClient(ws);
    });
  });

  return wss;
}

export function broadcastToSession(sessionId, eventPayload) {
  const set = sessionSubscribers.get(String(sessionId));
  if (!set || set.size === 0) return;

  const message = JSON.stringify(eventPayload);
  for (const client of set) {
    if (client.readyState === 1) {
      client.send(message);
    }
  }
}