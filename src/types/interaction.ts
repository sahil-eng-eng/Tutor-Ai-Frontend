// ── INTERACTION TYPES ────────────────────────────────────────

export type HandRaiseRequest = {
  session_id: string;
  timestamp_in_session_seconds: number;
};

export type HandRaiseResponse = {
  status: string;
  acknowledgement: string;
  interaction_id: string;
};

export type LiveDoubtRequest = {
  query_text: string;
  segment_order?: number;
};

export type DoubtSSEEvent =
  | { type: "doubt_start"; query: string }
  | { type: "text"; value: string; chunk: number }
  | { type: "doubt_end"; chunk: number }
  | { type: "mcq_start" }
  | { type: "mcq_data"; question: string; options: string[]; correct_answer: string; explanation: string }
  | { type: "mcq_end"; chunk: number }
  | { type: "error"; code: string; message: string };

export type DoubtRequest = FormData;

export type DoubtResponse = {
  id: string;
  session_id: string;
  doubt_text: string | null;
  ai_response: string;
  resolution_method: string;
  is_resolved: boolean;
  timestamp_in_session_seconds: number;
};

export type ResolveDoubtRequest = {
  doubt_id: string;
  resolution_method: string;
  user_message?: string;
};

export type PulseRecordRequest = {
  focus_level: number;
  notes?: string;
  timestamp_in_session_seconds?: number;
};

export type PulseRecordResponse = {
  id: string;
  session_id: string;
  metric_type: string;
  score: number;
  max_score: number;
  attention_status: string;
  should_trigger_mcq: boolean;
  recommendation: string;
  pulse_percentage: number;
};

export type PulseAdjustRequest = {
  adjustment: number;
  reason?: string;
  timestamp_in_session_seconds?: number;
};

export type PulseAdjustResponse = {
  session_id: string;
  pulse_percentage: number;
  delta_applied: number;
  reason: string;
};

export type ActivityType =
  | "doubt_raised"
  | "chat_message"
  | "hand_raise"
  | "mcq_correct"
  | "mcq_incorrect"
  | "go_ahead"
  | "config_change"
  | "inactivity";

export type PulseActivityRequest = {
  activity_type: ActivityType;
  timestamp_in_session_seconds?: number;
};

export type PulseActivityResponse = {
  session_id: string;
  activity_type: ActivityType;
  delta_applied: number;
  pulse_percentage: number;
};

export type PulseSummaryResponse = {
  session_id: string;
  current_status: string;
  average_score: number;
  total_readings: number;
  recommendation: string;
  pulse_percentage: number;
  recent_metrics: unknown[];
};

export type McqQuestion = {
  id: string;
  question: string;
  options: string[];
  correct_answer: string;
  explanation: string;
};

export type McqGenerateResponse = {
  questions: McqQuestion[];
};

export type McqSubmitRequest = {
  session_id: string;
  question_id: string;
  user_answer: string;
};

export type McqSubmitResponse = {
  question_id: string;
  user_answer: string;
  correct_answer: string;
  is_correct: boolean;
  explanation: string;
  celebration_message: string | null;
  pulse_percentage: number;
};

export type ChatRequest = {
  session_id: string;
  message: string;
  timestamp_in_session_seconds?: number;
};

export type ChatResponse = {
  id: string;
  session_id: string;
  interaction_type: string;
  user_message: string;
  ai_response: string;
  timestamp_in_session_seconds: number;
};

export type LiveDoubtActivityType = "live_doubt_resolved";
