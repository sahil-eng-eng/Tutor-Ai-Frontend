// ── SESSION TYPES ────────────────────────────────────────────

export type UserProfession =
  | "student"
  | "college_student"
  | "working_professional"
  | "competitive_exams";

export type SessionMood =
  | "very_focused"
  | "focused"
  | "light"
  | "non_attentive"
  | "tired"
  | "curious"
  | "exam_prep";

export type ModelPersonality =
  | "strict"
  | "very_friendly"
  | "attentive"
  | "funny"
  | "motivational"
  | "patient"
  | "storyteller";

export type DurationType = "user_defined" | "ai_determined";

export type SessionMode = "single_session" | "multiple_sessions";

export type StudyLevel =
  | "beginner"
  | "basic"
  | "intermediate"
  | "advanced"
  | "expert";

export type SessionType =
  | "basic_overview"
  | "revision"
  | "intermediate"
  | "exam_focused"
  | "in_depth";

export type SessionStatus =
  | "draft"
  | "in_progress"
  | "paused"
  | "completed"
  | "cancelled";

export type CreateSessionRequest = {
  user_profession: UserProfession;
  concept_name: string;
  description?: string;
  mood: SessionMood;
  model_personality: ModelPersonality;
  language?: string;
  duration_type: DurationType;
  duration_minutes?: number;
  voice_id?: string | null;
  session_mode: SessionMode;
  study_level: StudyLevel;
  entire_session_type: SessionType;
  board_id?: string | null;
  class_name?: string | null;
  subject_id?: string | null;
  chapter_id?: string | null;
  topic_id?: string | null;
  university?: string | null;
  course?: string | null;
  semester?: number | null;
  professional_background?: string | null;
  material_ids?: string[];
};

export type SegmentResponse = {
  id: string;
  session_id: string;
  segment_order: number;
  segment_type: string;
  title: string;
  content_script: string | null;
  key_points: string[];
  teaching_notes: string | null;
  duration_seconds: number;
  whiteboard_cues: unknown;
  animation_cues: unknown;
  status: string;
  created_at: string;
};

export type SessionEvaluationSegment = {
  segment_order: number;
  segment_type: string;
  title: string;
  description?: string;
  key_points: string[];
  duration_seconds: number;
  teaching_approach: string;
};

export type SessionEvaluation = {
  session_overview: {
    main_concept: string;
    description: string;
    target_audience: string;
    estimated_total_duration_seconds: number;
    difficulty_rating: number;
    prerequisites: string[];
  };
  segments: SessionEvaluationSegment[];
  teaching_strategy: {
    personality_approach: string;
    mood_adaptation: string;
    engagement_techniques: string[];
    language_style: string;
  };
};

export type SessionConfigResponse = {
  id: string;
  session_id: string;
  mood: SessionMood;
  personality: ModelPersonality;
  study_level: StudyLevel;
  language: string;
  voice_id?: string | null;
  extra?: {
    tts?: {
      hinglish_enabled?: boolean;
    };
    [key: string]: unknown;
  } | null;
  updated_at: string;
};

export type SessionResponse = {
  id: string;
  user_id: string;
  user_profession: UserProfession;
  concept_name: string;
  mood: SessionMood;
  model_personality: ModelPersonality;
  language: string;
  duration_type: DurationType;
  duration_minutes: number | null;
  voice_id?: string | null;
  session_mode: SessionMode;
  study_level: StudyLevel;
  entire_session_type: SessionType;
  status: SessionStatus;
  ai_model_used: string;
  pulse_percentage: number;
  completion_percentage: number;
  university: string | null;
  course: string | null;
  semester: number | null;
  session_evaluation: SessionEvaluation | null;
  segments: SegmentResponse[];
  config: SessionConfigResponse | null;
  created_at: string;
  updated_at: string;
};

export type SessionListItem = {
  id: string;
  concept_name: string;
  status: SessionStatus;
  study_level: StudyLevel;
  completion_percentage: number;
  subject_name: string | null;
  created_at: string;
};

export type UpdateSessionConfigRequest = {
  mood?: SessionMood;
  model_personality?: ModelPersonality;
  language?: string;
  study_level?: StudyLevel;
  voice_id?: string;
};

export type UpdateEvaluationRequest = {
  session_evaluation: SessionEvaluation;
};

export type SessionPreviewResponse = {
  session_id: string;
  concept_name: string;
  description: string | null;
  user_profession: UserProfession;
  status: SessionStatus;
  total_duration_seconds: number;
  session_evaluation: SessionEvaluation;
};

export type SessionEndResponse = {
  session_id: string;
  status: string;
  goodbye_message: string;
  completion_percentage: number;
};

export type SessionConfigUpdateResponse = {
  session_id: string;
  applied: Partial<UpdateSessionConfigRequest>;
};

export type PlaylistListItem = {
  id: string;
  title: string;
  concept_name: string;
  total_sessions: number;
  completed_sessions: number;
  is_complete: boolean;
  created_at: string;
};

export type PlaylistsListResponse = {
  playlists: PlaylistListItem[];
  total: number;
  page: number;
  page_size: number;
};

export type PlaylistResponse = {
  id: string;
  user_id: string;
  title: string;
  concept_name: string;
  total_sessions: number;
  is_complete: boolean;
  sessions: SessionResponse[];
  created_at: string;
};
