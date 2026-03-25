// ── MATERIAL TYPES ──────────────────────────────────────────

export type MaterialResponse = {
  id: string;
  user_id: string;
  session_id: string | null;
  file_name: string;
  file_type: string;
  file_size: number | null;
  extracted_content: string;
  processed: boolean;
  created_at: string;
};

export type PaginatedMaterialsResponse = {
  materials: MaterialResponse[];
  total: number;
  page: number;
  page_size: number;
};
