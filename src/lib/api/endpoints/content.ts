import { useMutation, useQuery } from "@tanstack/react-query";
import axiosInstance from "@/lib/api/axios";
import { QUERY_KEYS } from "@/lib/constants";
import type {
  ApiError,
  ApiResponse,
  ContentResponse,
  NotesResponse,
  WhiteboardTimelineSegment,
} from "@/types";

// ── API FUNCTIONS ───────────────────────────────────────────

export const contentApi = {
  generateContent: (sessionId: string, data: { segment_order: number }) =>
    axiosInstance
      .post<ApiResponse<ContentResponse>>(
        `/sessions/${sessionId}/content/generate`,
        data
      )
      .then((r) => r.data),

  getContent: (sessionId: string, contentId: string) =>
    axiosInstance
      .get<ApiResponse<ContentResponse>>(
        `/sessions/${sessionId}/content/${contentId}`
      )
      .then((r) => r.data),

  generateNotes: (sessionId: string) =>
    axiosInstance
      .post<ApiResponse<NotesResponse>>(
        `/sessions/${sessionId}/content/notes`
      )
      .then((r) => r.data),

  downloadNotesPdf: (sessionId: string) =>
    axiosInstance
      .get<Blob>(`/sessions/${sessionId}/content/notes/pdf`, {
        responseType: "blob",
      })
      .then((r) => r.data),

  getWhiteboardTimeline: (sessionId: string) =>
    axiosInstance
      .get<ApiResponse<WhiteboardTimelineSegment[]>>(
        `/sessions/${sessionId}/content/whiteboard/timeline`
      )
      .then((r) => r.data),

  consolidateSegmentNotes: (
    sessionId: string,
    data: {
      segment_order: number;
      segment_title?: string;
      notes: { title?: string; text: string; type: string; block_title?: string }[];
    },
  ) =>
    axiosInstance
      .post<ApiResponse<{ segment_order: number; persisted: boolean }>>(
        `/content/${sessionId}/notes/segment`,
        data,
      )
      .then((r) => r.data),
};

// ── REACT QUERY HOOKS ───────────────────────────────────────

export function useContentDetailQuery(sessionId: string, contentId: string) {
  return useQuery<ApiResponse<ContentResponse>, ApiError>({
    queryKey: QUERY_KEYS.CONTENT_DETAIL(sessionId, contentId),
    queryFn: () => contentApi.getContent(sessionId, contentId),
    enabled: !!sessionId && !!contentId,
  });
}

export function useWhiteboardTimelineQuery(sessionId: string) {
  return useQuery<ApiResponse<WhiteboardTimelineSegment[]>, ApiError>({
    queryKey: QUERY_KEYS.WHITEBOARD_TIMELINE(sessionId),
    queryFn: () => contentApi.getWhiteboardTimeline(sessionId),
    enabled: !!sessionId,
  });
}

export function useGenerateContentMutation(sessionId: string) {
  return useMutation<
    ApiResponse<ContentResponse>,
    ApiError,
    { segment_order: number }
  >({
    mutationFn: (data) => contentApi.generateContent(sessionId, data),
  });
}

export function useGenerateNotesMutation(sessionId: string) {
  return useMutation<ApiResponse<NotesResponse>, ApiError, void>({
    mutationFn: () => contentApi.generateNotes(sessionId),
  });
}

export function useDownloadNotesPdfMutation(sessionId: string) {
  return useMutation<Blob, ApiError, void>({
    mutationFn: () => contentApi.downloadNotesPdf(sessionId),
  });
}
