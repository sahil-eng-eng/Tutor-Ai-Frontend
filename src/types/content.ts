// ── CONTENT TYPES ───────────────────────────────────────────

export type AnimationData = {
  id: string;
  animation_type: string;
  animation_data: Record<string, unknown>;
  trigger_text: string;
  segment_order: number;
};

export type WhiteboardData = {
  id: string;
  drawing_instructions: Record<string, unknown>;
  segment_order: number;
};

export type ContentResponse = {
  animations: AnimationData[];
  whiteboards: WhiteboardData[];
  notes: NotesResponse | null;
  timeline: TimelineEvent[];
};

export type TimelineEvent = {
  time_seconds: number;
  type: string;
  description: string;
};

export type NotesResponse = {
  id: string;
  session_id: string;
  content_markdown: string;
  key_points: string[];
  formulas: string[];
  transcript: string;
};

export type WhiteboardTimelineEvent = {
  type: string;
  content?: string;
  position?: string;
  style?: string;
  nodes?: { id: string; label: string }[];
  edges?: { from: string; to: string }[];
  step_number?: number;
  description?: string;
  language?: string;
  code?: string;
  headers?: string[];
  rows?: string[][];
  shape_type?: string;
  label?: string;
};

export type WhiteboardTimelineSegment = {
  segment_order: number;
  segment_title: string;
  events: WhiteboardTimelineEvent[];
};
