// ── AUTH TYPES ───────────────────────────────────────────────

export type UserType =
  | "school_student"
  | "college_student"
  | "working_professional"
  | "self_learner"
  | "competitive_exam";

export type UserResponse = {
  id: string;
  email: string;
  full_name: string;
  user_type: UserType;
  age: number | null;
  grade: string | null;
  board: string | null;
  institution: string | null;
  preferred_language: string;
  bio: string | null;
  is_active: boolean;
  is_verified: boolean;
  is_2fa_enabled: boolean;
  created_at: string;
  updated_at: string;
};

export type TokenResponse = {
  user: UserResponse;
  tokens: {
    access_token: string;
    refresh_token: string;
    token_type: string;
  };
};

export type RegisterRequest = {
  email: string;
  password: string;
  full_name: string;
  user_type: UserType;
  age?: number;
  grade?: string;
  board?: string;
  institution?: string;
  preferred_language?: string;
};

export type LoginRequest = {
  email: string;
  password: string;
};

export type VerifyEmailRequest = {
  token: string;
};

export type ForgotPasswordRequest = {
  email: string;
};

export type ResetPasswordRequest = {
  token: string;
  new_password: string;
};

export type RefreshTokenRequest = {
  refresh_token: string;
};

export type RefreshTokenResponse = {
  access_token: string;
  refresh_token: string;
  token_type: string;
};

export type ChangePasswordRequest = {
  current_password: string;
  new_password: string;
};

export type UpdateProfileRequest = {
  full_name?: string;
  age?: number;
  grade?: string;
  board?: string;
  institution?: string;
  preferred_language?: string;
  bio?: string;
};

export type TwoFactorSetupResponse = {
  secret: string;
  provisioning_uri: string;
  qr_code_base64: string;
};

export type TwoFactorCodeRequest = {
  totp_code: string;
};

export type TwoFactorConfirmResponse = {
  message: string;
  is_2fa_enabled: boolean;
};

export type UserStatsResponse = {
  hours_studied: number;
  day_streak: number;
  topics_mastered: number;
  avg_score: number;
  weekly_hours: number[];
};
