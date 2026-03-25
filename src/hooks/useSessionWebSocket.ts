import { useEffect, useRef, useCallback, useState } from "react";
import { STORAGE_KEYS } from "@/lib/constants";
import env from "@/lib/env";

// ── Server → Client message types ──────────────────────────

type WSServerMessage =
  | { type: "authenticated"; user_id: string }
  | { type: "hand_raise_ack"; message: string; session_paused: boolean }
  | { type: "doubt_response"; response: string; doubt_id: string }
  | { type: "chat_response"; response: string; timestamp: number }
  | { type: "doubt_resolved"; message: string }
  | { type: "config_updated"; applied: Record<string, string> }
  | { type: "celebration"; message: string; score_delta: number }
  | { type: "mcq_feedback"; message: string; explanation: string }
  | { type: "pong" }
  | { type: "error"; message: string };

// ── Handler callback types ──────────────────────────────────

export type WSHandlers = {
  onHandRaiseAck?: (data: { message: string; session_paused: boolean }) => void;
  onDoubtResponse?: (data: { response: string; doubt_id: string }) => void;
  onChatResponse?: (data: { response: string; timestamp: number }) => void;
  onDoubtResolved?: (data: { message: string }) => void;
  onConfigUpdated?: (data: { applied: Record<string, string> }) => void;
  onCelebration?: (data: { message: string; score_delta: number }) => void;
  onMcqFeedback?: (data: { message: string; explanation: string }) => void;
  onError?: (message: string) => void;
};

// ── Hook ────────────────────────────────────────────────────

export function useSessionWebSocket(sessionId: string, handlers: WSHandlers) {
  const wsRef = useRef<WebSocket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  // Keep handlers ref current on every render without re-triggering the connection
  const handlersRef = useRef(handlers);
  useEffect(() => {
    handlersRef.current = handlers;
  });

  const send = useCallback(
    (data: Record<string, unknown>) => {
      if (wsRef.current?.readyState === WebSocket.OPEN && isAuthenticated) {
        wsRef.current.send(JSON.stringify(data));
      }
    },
    [isAuthenticated]
  );

  useEffect(() => {
    if (!sessionId) return;

    const token = localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
    const wsUrl = `${env.WS_BASE_URL}/ws/session/${sessionId}`;

    let ws: WebSocket;
    try {
      ws = new WebSocket(wsUrl);
    } catch {
      // WS URL may not be configured in local dev — fail silently
      return;
    }

    wsRef.current = ws;

    ws.onopen = () => {
      setIsConnected(true);
      ws.send(JSON.stringify({ action: "authenticate", token }));
    };

    ws.onmessage = (event) => {
      let parsed: WSServerMessage;
      try {
        parsed = JSON.parse(event.data as string) as WSServerMessage;
      } catch {
        return;
      }

      switch (parsed.type) {
        case "authenticated":
          setIsAuthenticated(true);
          break;
        case "hand_raise_ack":
          handlersRef.current.onHandRaiseAck?.({
            message: parsed.message,
            session_paused: parsed.session_paused,
          });
          break;
        case "doubt_response":
          handlersRef.current.onDoubtResponse?.({
            response: parsed.response,
            doubt_id: parsed.doubt_id,
          });
          break;
        case "chat_response":
          handlersRef.current.onChatResponse?.({
            response: parsed.response,
            timestamp: parsed.timestamp,
          });
          break;
        case "doubt_resolved":
          handlersRef.current.onDoubtResolved?.({ message: parsed.message });
          break;
        case "config_updated":
          handlersRef.current.onConfigUpdated?.({ applied: parsed.applied });
          break;
        case "celebration":
          handlersRef.current.onCelebration?.({
            message: parsed.message,
            score_delta: parsed.score_delta,
          });
          break;
        case "mcq_feedback":
          handlersRef.current.onMcqFeedback?.({
            message: parsed.message,
            explanation: parsed.explanation,
          });
          break;
        case "error":
          handlersRef.current.onError?.(parsed.message);
          break;
        default:
          break;
      }
    };

    ws.onerror = () => {
      setIsConnected(false);
      setIsAuthenticated(false);
    };

    ws.onclose = () => {
      setIsConnected(false);
      setIsAuthenticated(false);
    };

    // Keep-alive ping every 30 seconds
    const pingInterval = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ action: "ping" }));
      }
    }, 30000);

    return () => {
      clearInterval(pingInterval);
      ws.close();
      wsRef.current = null;
    };
  }, [sessionId]);

  return {
    isConnected,
    isAuthenticated,
    sendHandRaise: (timestamp: number) =>
      send({ action: "hand_raise", timestamp }),
    sendChat: (message: string, isDoubt: boolean) =>
      send({ action: "chat", message, is_doubt: isDoubt }),
    sendDoubtResolved: () => send({ action: "doubt_resolved" }),
    sendGoAhead: () => send({ action: "go_ahead" }),
    sendConfigChange: (changes: Record<string, unknown>) =>
      send({ action: "config_change", changes }),
    sendMcqAnswer: (isCorrect: boolean) =>
      send({ action: "mcq_answer", is_correct: isCorrect }),
  };
}
