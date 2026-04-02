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
  is_visual_hint?: boolean;
  readable_text?: string;
  hinglish?: string;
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

// ── STRUCTURED BLOCK / SEGMENT EVENTS ────────────────────────
// New-format events emitted by the structured streaming backend.

export type SSEBlockStartEvent = {
  type: "block_start";
  blockId: string;
  title: string;
  chunk?: number;
};

export type SSEBlockEndEvent = {
  type: "block_end";
  blockId: string;
  references?: string[];
  next?: string[];
  chunk?: number;
};

export type SSESectionStartEvent = {
  type: "section_start";
  heading: string;
  importance?: string;
  readable_text?: string;
  hinglish?: string;
  chunk?: number;
};

export type SSEVisualHintEvent = {
  type: "visual_hint";
  text: string;
  readable_text?: string;
  image_url?: string | null;
  chunk?: number;
};

export type SSEImageReadyEvent = {
  type: "image_ready";
  blockId: string;
  visualHintIndex?: number;
  image_url: string;
  chunk?: number;
};

export type SSEListStartEvent = { type: "list_start"; chunk?: number };

export type SSEListItemEvent = {
  type: "list_item";
  value: string;
  readable_text?: string;
  hinglish?: string;
  chunk?: number;
};

export type SSEListEndEvent = { type: "list_end"; chunk?: number };

export type SSEQuestionEvent = {
  type: "question";
  question: string;
  options: string[];
  answer: string;
  readable_text?: string;
  hinglish?: string;
  chunk?: number;
};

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
  | SSEMcqEndEvent
  | SSEBlockStartEvent
  | SSEBlockEndEvent
  | SSESectionStartEvent
  | SSEVisualHintEvent
  | SSEListStartEvent
  | SSEListItemEvent
  | SSEListEndEvent
  | SSEQuestionEvent
  | SSEImageReadyEvent;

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

// ── STRUCTURED BLOCK CONTENT TYPES ───────────────────────────
// Used by WhiteboardCanvas to render the live streaming block content.

export type BlockContentItem =
  | { kind: "section"; heading: string }
  | { kind: "visual_hint"; text: string; image_url?: string | null }
  | { kind: "text"; value: string }
  | { kind: "list_start" }
  | { kind: "list_item"; value: string }
  | { kind: "list_end" }
  | { kind: "question"; question: string; options: string[]; answer: string };

export type StreamBlock = {
  id: string;
  title: string;
  content: BlockContentItem[];
  references?: string[];
  next?: string[];
  /** URL of the generated educational image for this block (from visual_hint) */
  imageUrl?: string | null;
};

export type NoteItem = {
  id: string;
  /** Note title (user-provided or auto-generated from block title) */
  title?: string;
  text: string;
  type: "user" | "ai";
  /** Block this note belongs to (set during streaming) */
  blockId?: string;
  blockTitle?: string;
  /** Segment this note belongs to (set after segment merge) */
  segmentOrder?: number;
  segmentTitle?: string;
  /** True for merged segment-level notes after segment_end */
  isSegmentNote?: boolean;
  /** Creation timestamp (ISO string) */
  createdAt?: string;
};
