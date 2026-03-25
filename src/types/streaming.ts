// ── SSE EVENT TYPES ───────────────────────────────────────────
// These types describe every structured event emitted by the
// GET /sessions/{id}/segments/{order}/stream SSE endpoint.

export type TutorEmotion =
  | "warm"
  | "curious"
  | "calm"
  | "excited"
  | "serious"
  | "friendly"
  | "neutral";

export type WhiteboardContentType =
  | "diagram"
  | "equation"
  | "chart"
  | "list"
  | "code"
  | "image";

// Individual SSE event shapes
export type SSESegmentStartEvent = {
  type: "segment_start";
  segment_order: number;
  title: string;
  duration_seconds: number;
  total_segments: number;
};

export type SSEEmotionEvent = {
  type: "emotion";
  value: TutorEmotion;
};

export type SSETextEvent = {
  type: "text";
  value: string;
};

export type SSEPauseEvent = {
  type: "pause";
  duration: number; // milliseconds
};

export type SSEWhiteboardEvent = {
  type: "whiteboard";
  action: string;
  content_type: WhiteboardContentType;
  description: string;
  id: string;
};

export type SSESegmentEndEvent = {
  type: "segment_end";
  segment_order: number;
};

export type SSESessionEndEvent = {
  type: "session_end";
  session_id: string;
};

export type SSEErrorEvent = {
  type: "error";
  code: "not_found" | "bad_request" | "server_error";
  message: string;
};

// MCQ events (session-stream quiz checks)
export type SSEMcqStartEvent = { type: "mcq_start" };
export type SSEMcqDataEvent = {
  type: "mcq_data";
  question: string;
  options: string[];
  correct_answer: string;
  explanation: string;
};
export type SSEMcqEndEvent = { type: "mcq_end"; chunk: number };

// Discriminated union — covers every possible event from the stream
export type SSEEvent =
  | SSESegmentStartEvent
  | SSEEmotionEvent
  | SSETextEvent
  | SSEPauseEvent
  | SSEWhiteboardEvent
  | SSESegmentEndEvent
  | SSESessionEndEvent
  | SSEErrorEvent
  | SSEMcqStartEvent
  | SSEMcqDataEvent
  | SSEMcqEndEvent;

// ── ELEVENLABS VOICE TYPES ────────────────────────────────────

export type ElevenLabsVoiceSettings = {
  stability: number;
  similarity_boost: number;
};

// Maps each TutorEmotion to the voice settings that match it
export type EmotionVoiceMap = Record<TutorEmotion, ElevenLabsVoiceSettings>;

// ── AUDIO QUEUE TYPES ─────────────────────────────────────────

export type AudioQueueTextItem = {
  kind: "text";
  text: string;
  voiceId: string;
  voiceSettings: ElevenLabsVoiceSettings;
};

export type AudioQueueSilenceItem = {
  kind: "silence";
  durationMs: number;
};

export type AudioQueueItem = AudioQueueTextItem | AudioQueueSilenceItem;

// ── WHITEBOARD STATE ──────────────────────────────────────────

export type ActiveWhiteboardItem = {
  id: string;
  action: string;
  content_type: WhiteboardContentType;
  description: string;
};
