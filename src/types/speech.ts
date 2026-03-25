// ── SPEECH / TTS TYPES ─────────────────────────────────────

export type SpeechEnrichRequest = {
  text: string;
  context?: string;
};

export type SpeechEnrichResponse = {
  enriched_text: string;
  markers: unknown[];
};

export type VoiceParamsRequest = {
  mood: string;
  personality: string;
  language: string;
};

export type VoiceParamsResponse = {
  stability: number;
  similarity_boost: number;
  style: number;
  use_speaker_boost: boolean;
};
