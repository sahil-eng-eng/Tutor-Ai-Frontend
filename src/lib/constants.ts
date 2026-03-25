export const ROUTES = {
  LOGIN: "/login",
  DASHBOARD: "/",
  CREATE_SESSION: "/create-session",
  ACTIVE_SESSION: "/session/active",
  POST_SESSION: "/session/complete",
  SESSIONS: "/sessions",
  SESSIONS_ACTIVE: "/sessions/active",
  SESSIONS_COMPLETED: "/sessions/completed",
  SESSIONS_PLAYLISTS: "/sessions/playlists",
  LIBRARY: "/library",
  LIBRARY_NOTES: "/library/notes",
  LIBRARY_UPLOADS: "/library/uploads",
  LIBRARY_QUESTIONS: "/library/questions",
  PROGRESS: "/progress",
  SETTINGS_ACCOUNT: "/settings/account",
  SETTINGS_PREFERENCES: "/settings/preferences",
  SUPPORT: "/support",
  ABOUT: "/about",
  PLATFORM: "/platform",
} as const;

export const QUERY_KEYS = {
  AUTH_ME: ["auth", "me"],
  SESSIONS_LIST: ["sessions", "list"],
  SESSION_DETAIL: (id: string) => ["sessions", "detail", id],
  SESSION_PREVIEW: (id: string) => ["sessions", "preview", id],
  PLAYLIST_DETAIL: (id: string) => ["playlists", "detail", id],
  BOARDS: ["curriculum", "boards"],
  BOARD_DETAIL: (id: string) => ["curriculum", "boards", id],
  SUBJECTS: (boardId: string) => ["curriculum", "subjects", boardId],
  CHAPTERS: (subjectId: string) => ["curriculum", "chapters", subjectId],
  TOPICS: (chapterId: string) => ["curriculum", "topics", chapterId],
  QUESTION_BANKS: ["curriculum", "question-banks"],
  VOICES: ["voices"],
  VOICE_DETAIL: (id: string) => ["voices", id],
  MATERIALS: ["materials"],
  MATERIAL_DETAIL: (id: string) => ["materials", id],
  CONTENT: (sessionId: string) => ["content", sessionId],
  CONTENT_DETAIL: (sessionId: string, contentId: string) => ["content", sessionId, contentId],
  WHITEBOARD_TIMELINE: (sessionId: string) => ["content", "whiteboard-timeline", sessionId],
  NOTES: (sessionId: string) => ["content", "notes", sessionId],
  PULSE: (sessionId: string) => ["interactions", "pulse", sessionId],
  DOUBTS: (sessionId: string) => ["interactions", "doubts", sessionId],
  USER_STATS: ["users", "me", "stats"],
  PLAYLISTS_LIST: ["playlists", "list"],
} as const;

export const STORAGE_KEYS = {
  ACCESS_TOKEN: "access_token",
  REFRESH_TOKEN: "refresh_token",
} as const;

export const USER_TYPES = {
  SCHOOL_STUDENT: "school_student",
  COLLEGE_STUDENT: "college_student",
  WORKING_PROFESSIONAL: "working_professional",
  SELF_LEARNER: "self_learner",
  COMPETITIVE_EXAM: "competitive_exam",
} as const;

export const SESSION_MOODS = {
  VERY_FOCUSED: "very_focused",
  FOCUSED: "focused",
  LIGHT: "light",
  NON_ATTENTIVE: "non_attentive",
  TIRED: "tired",
  CURIOUS: "curious",
  EXAM_PREP: "exam_prep",
} as const;

export const MODEL_PERSONALITIES = {
  STRICT: "strict",
  VERY_FRIENDLY: "very_friendly",
  ATTENTIVE: "attentive",
  FUNNY: "funny",
  MOTIVATIONAL: "motivational",
  PATIENT: "patient",
  STORYTELLER: "storyteller",
} as const;

export const STUDY_LEVELS = {
  BEGINNER: "beginner",
  BASIC: "basic",
  INTERMEDIATE: "intermediate",
  ADVANCED: "advanced",
  EXPERT: "expert",
} as const;

export const SESSION_TYPES = {
  BASIC_OVERVIEW: "basic_overview",
  REVISION: "revision",
  INTERMEDIATE: "intermediate",
  EXAM_FOCUSED: "exam_focused",
  IN_DEPTH: "in_depth",
} as const;

export const PROFESSIONS = {
  STUDENT: "student",
  COLLEGE_STUDENT: "college_student",
  WORKING_PROFESSIONAL: "working_professional",
  COMPETITIVE_EXAMS: "competitive_exams",
} as const;

// ── ElevenLabs TTS constants ──────────────────────────────────

/** Fallback voice ID when no voice is selected in the session */
export const ELEVENLABS_DEFAULT_VOICE_ID = "hpp4J3VqNfWAUOO0d1Us" as const;

/**
 * Maps each tutor emotion to ElevenLabs voice_settings.
 * Values sourced from the backend streaming architecture doc.
 */
export const ELEVENLABS_EMOTION_VOICE_MAP = {
  warm:     { stability: 0.65, similarity_boost: 0.80 },
  excited:  { stability: 0.40, similarity_boost: 0.85 },
  calm:     { stability: 0.80, similarity_boost: 0.70 },
  curious:  { stability: 0.55, similarity_boost: 0.75 },
  serious:  { stability: 0.85, similarity_boost: 0.65 },
  friendly: { stability: 0.50, similarity_boost: 0.80 },
  neutral:  { stability: 0.70, similarity_boost: 0.75 },
} as const;

/** How long (ms) to wait after segment_end before auto-advancing */
export const SEGMENT_ADVANCE_DELAY_MS = 500 as const;

/** Pulse polling interval — sync every 30 seconds */
export const PULSE_POLL_INTERVAL_MS = 30_000 as const;

/** Inactivity threshold before recording an inactivity event */
export const INACTIVITY_THRESHOLD_SECONDS = 120 as const;

/** How often to check for inactivity */
export const INACTIVITY_CHECK_INTERVAL_MS = 30_000 as const;
