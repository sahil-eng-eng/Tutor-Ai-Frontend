// ── CURRICULUM TYPES ─────────────────────────────────────────

export type BoardType = "school" | "university" | "competitive_exam";

export type BoardResponse = {
  id: string;
  name: string;
  description: string;
  country: string;
  board_type: BoardType;
  created_at: string;
};

export type SubjectResponse = {
  id: string;
  board_id: string;
  name: string;
  grade: string | null;
  semester: string | null;
  description: string;
  created_at: string;
};

export type ChapterResponse = {
  id: string;
  subject_id: string;
  name: string;
  chapter_number: number;
  description: string;
  estimated_hours: number;
  created_at: string;
};

export type TopicResponse = {
  id: string;
  chapter_id: string;
  name: string;
  topic_number: number;
  description: string;
  key_concepts: string[];
  estimated_minutes: number;
  created_at: string;
};

export type QuestionBankQuestion = {
  question: string;
  answer: string;
  difficulty: string;
  type: string;
};

export type QuestionBankResponse = {
  id: string;
  user_id: string | null;
  topic_id: string;
  title: string;
  is_predefined: boolean;
  questions: QuestionBankQuestion[];
  created_at: string;
};
