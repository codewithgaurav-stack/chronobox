import { useEffect, useRef, useState } from "react";

const RAW_WS_BASE =
  import.meta.env.VITE_WS_URL || "wss://chronobox-backend.onrender.com";
const WS_BASE = RAW_WS_BASE.replace(/\/+$/, "")
  .replace(/^https:\/\//i, "wss://")
  .replace(/^http:\/\//i, "ws://");

export function useTerminalSocket(sessionId, onEvent) {
  const [connected, setConnected] = useState(false);
  const wsRef = useRef(null);
  const handlerRef = useRef(onEvent);

  useEffect(() => {
    handlerRef.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    let closedByCleanup = false;
    let reconnectTimer = null;

    function connect() {
      const query = sessionId
        ? `?sessionId=${encodeURIComponent(sessionId)}`
        : "";
      const ws = new WebSocket(`${WS_BASE}${query}`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (closedByCleanup) return;
        setConnected(true);
        if (sessionId) {
          ws.send(JSON.stringify({ type: "subscribe", sessionId }));
        }
      };

      ws.onmessage = (event) => {
        if (closedByCleanup) return;
        try {
          const parsed = JSON.parse(event.data);
          if (typeof handlerRef.current === "function") {
            handlerRef.current(parsed);
          }
        } catch {
          // Ignore non-JSON frame
        }
      };

      ws.onclose = () => {
        setConnected(false);
        if (!closedByCleanup) {
          reconnectTimer = setTimeout(connect, 2000);
        }
      };

      ws.onerror = () => {
        if (!closedByCleanup && ws.readyState < WebSocket.CLOSING) {
          ws.close();
        }
      };
    }

    connect();

    return () => {
      closedByCleanup = true;
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
      }
      const currentWs = wsRef.current;
      if (currentWs) {
        currentWs.onopen = null;
        currentWs.onmessage = null;
        currentWs.onclose = null;
        currentWs.onerror = null;
        if (
          currentWs.readyState === WebSocket.OPEN ||
          currentWs.readyState === WebSocket.CONNECTING
        ) {
          currentWs.close();
        }
      }
    };
  }, [sessionId]);

  return { connected };
}