// ── SHARED API TYPES ────────────────────────────────────────

export type ApiResponse<T> = {
  success: boolean;
  message: string;
  data: T;
};

export type ApiError = {
  success: false;
  message: string;
  data: null;
};

export type PaginatedResponse<T> = {
  sessions: T[];
  total: number;
  page: number;
  page_size: number;
};
