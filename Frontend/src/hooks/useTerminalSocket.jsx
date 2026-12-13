import { useEffect, useRef, useState } from "react";

const WS_BASE = import.meta.env.VITE_WS_URL || "wss://chronobox-backend.onrender.com";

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
      const query = sessionId ? `?sessionId=${encodeURIComponent(sessionId)}` : "";
      const ws = new WebSocket(`${WS_BASE}${query}`);
      wsRef.current = ws;

      ws.onopen = () => {
        setConnected(true);
        if (sessionId) {
          ws.send(JSON.stringify({ type: "subscribe", sessionId }));
        }
      };

      ws.onmessage = (event) => {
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
        ws.close();
      };
    }

    connect();

    return () => {
      closedByCleanup = true;
      clearTimeout(reconnectTimer);
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [sessionId]);

  return { connected };
}