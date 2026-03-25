import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axiosInstance from "@/lib/api/axios";
import { QUERY_KEYS } from "@/lib/constants";
import type {
  ApiError,
  ApiResponse,
  PaginatedResponse,
  CreateSessionRequest,
  SessionResponse,
  SessionListItem,
  SessionPreviewResponse,
  SessionEndResponse,
  SessionConfigResponse,
  SessionConfigUpdateResponse,
  UpdateSessionConfigRequest,
  UpdateEvaluationRequest,
  SegmentResponse,
  PlaylistResponse,
  PlaylistListItem,
  PlaylistsListResponse,
} from "@/types";

// ── API FUNCTIONS ───────────────────────────────────────────

export const sessionsApi = {
  create: (data: CreateSessionRequest) =>
    axiosInstance
      .post<ApiResponse<SessionResponse>>("/sessions", data)
      .then((r) => r.data),

  list: (page = 1, pageSize = 20) =>
    axiosInstance
      .get<ApiResponse<PaginatedResponse<SessionListItem>>>("/sessions", {
        params: { page, page_size: pageSize },
      })
      .then((r) => r.data),

  getDetail: (sessionId: string) =>
    axiosInstance
      .get<ApiResponse<SessionResponse>>(`/sessions/${sessionId}`)
      .then((r) => r.data),

  start: (sessionId: string) =>
    axiosInstance
      .post<ApiResponse<SessionResponse>>(`/sessions/${sessionId}/start`)
      .then((r) => r.data),

  pause: (sessionId: string) =>
    axiosInstance
      .post<ApiResponse<SessionResponse>>(`/sessions/${sessionId}/pause`)
      .then((r) => r.data),

  complete: (sessionId: string) =>
    axiosInstance
      .post<ApiResponse<SessionResponse>>(`/sessions/${sessionId}/complete`)
      .then((r) => r.data),

  cancel: (sessionId: string) =>
    axiosInstance
      .post<ApiResponse<SessionResponse>>(`/sessions/${sessionId}/cancel`)
      .then((r) => r.data),

  end: (sessionId: string) =>
    axiosInstance
      .post<ApiResponse<SessionEndResponse>>(`/sessions/${sessionId}/end`)
      .then((r) => r.data),

  updateConfig: (sessionId: string, data: UpdateSessionConfigRequest) =>
    axiosInstance
      .patch<ApiResponse<SessionConfigUpdateResponse>>(
        `/sessions/${sessionId}/config`,
        data
      )
      .then((r) => r.data),

  getPreview: (sessionId: string) =>
    axiosInstance
      .get<ApiResponse<SessionPreviewResponse>>(
        `/sessions/${sessionId}/preview`
      )
      .then((r) => r.data),

  updateEvaluation: (sessionId: string, data: UpdateEvaluationRequest) =>
    axiosInstance
      .put<ApiResponse<SessionPreviewResponse>>(
        `/sessions/${sessionId}/evaluation`,
        data
      )
      .then((r) => r.data),

  generateSegment: (sessionId: string, segmentOrder: number) =>
    axiosInstance
      .post<ApiResponse<SegmentResponse>>(
        `/sessions/${sessionId}/segments/${segmentOrder}/generate`
      )
      .then((r) => r.data),

  getPlaylist: (playlistId: string) =>
    axiosInstance
      .get<ApiResponse<PlaylistResponse>>(
        `/sessions/playlists/${playlistId}`
      )
      .then((r) => r.data),

  listPlaylists: (page = 1, pageSize = 20) =>
    axiosInstance
      .get<ApiResponse<PlaylistsListResponse>>("/sessions/playlists", {
        params: { page, page_size: pageSize },
      })
      .then((r) => r.data),
};

// ── REACT QUERY HOOKS ───────────────────────────────────────

export function useCreateSessionMutation() {
  const queryClient = useQueryClient();
  return useMutation<ApiResponse<SessionResponse>, ApiError, CreateSessionRequest>({
    mutationFn: sessionsApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.SESSIONS_LIST });
    },
  });
}

export function useSessionsListQuery(page = 1, pageSize = 20) {
  return useQuery<ApiResponse<PaginatedResponse<SessionListItem>>, ApiError>({
    queryKey: [...QUERY_KEYS.SESSIONS_LIST, page, pageSize],
    queryFn: () => sessionsApi.list(page, pageSize),
    staleTime: 30 * 1000,
  });
}

export function useSessionDetailQuery(sessionId: string) {
  return useQuery<ApiResponse<SessionResponse>, ApiError>({
    queryKey: QUERY_KEYS.SESSION_DETAIL(sessionId),
    queryFn: () => sessionsApi.getDetail(sessionId),
    enabled: !!sessionId,
    staleTime: 10 * 1000,
  });
}

export function useSessionPreviewQuery(sessionId: string) {
  return useQuery<ApiResponse<SessionPreviewResponse>, ApiError>({
    queryKey: QUERY_KEYS.SESSION_PREVIEW(sessionId),
    queryFn: () => sessionsApi.getPreview(sessionId),
    enabled: !!sessionId,
  });
}

export function useStartSessionMutation() {
  const queryClient = useQueryClient();
  return useMutation<ApiResponse<SessionResponse>, ApiError, string>({
    mutationFn: sessionsApi.start,
    onSuccess: (_data, sessionId) => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.SESSION_DETAIL(sessionId) });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.SESSIONS_LIST });
    },
  });
}

export function usePauseSessionMutation() {
  const queryClient = useQueryClient();
  return useMutation<ApiResponse<SessionResponse>, ApiError, string>({
    mutationFn: sessionsApi.pause,
    onSuccess: (_data, sessionId) => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.SESSION_DETAIL(sessionId) });
    },
  });
}

export function useCompleteSessionMutation() {
  const queryClient = useQueryClient();
  return useMutation<ApiResponse<SessionResponse>, ApiError, string>({
    mutationFn: sessionsApi.complete,
    onSuccess: (_data, sessionId) => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.SESSION_DETAIL(sessionId) });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.SESSIONS_LIST });
    },
  });
}

export function useCancelSessionMutation() {
  const queryClient = useQueryClient();
  return useMutation<ApiResponse<SessionResponse>, ApiError, string>({
    mutationFn: sessionsApi.cancel,
    onSuccess: (_data, sessionId) => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.SESSION_DETAIL(sessionId) });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.SESSIONS_LIST });
    },
  });
}

export function useEndSessionMutation() {
  const queryClient = useQueryClient();
  return useMutation<ApiResponse<SessionEndResponse>, ApiError, string>({
    mutationFn: sessionsApi.end,
    onSuccess: (_data, sessionId) => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.SESSION_DETAIL(sessionId) });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.SESSIONS_LIST });
    },
  });
}

export function useUpdateSessionConfigMutation(sessionId: string) {
  const queryClient = useQueryClient();
  return useMutation<ApiResponse<SessionConfigUpdateResponse>, ApiError, UpdateSessionConfigRequest>({
    mutationFn: (data) => sessionsApi.updateConfig(sessionId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.SESSION_DETAIL(sessionId) });
    },
  });
}

export function useUpdateEvaluationMutation(sessionId: string) {
  const queryClient = useQueryClient();
  return useMutation<ApiResponse<SessionPreviewResponse>, ApiError, UpdateEvaluationRequest>({
    mutationFn: (data) => sessionsApi.updateEvaluation(sessionId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.SESSION_PREVIEW(sessionId) });
    },
  });
}

export function useGenerateSegmentMutation(sessionId: string) {
  const queryClient = useQueryClient();
  return useMutation<ApiResponse<SegmentResponse>, ApiError, number>({
    mutationFn: (segmentOrder) => sessionsApi.generateSegment(sessionId, segmentOrder),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.SESSION_DETAIL(sessionId) });
    },
  });
}

export function usePlaylistDetailQuery(playlistId: string) {
  return useQuery<ApiResponse<PlaylistResponse>, ApiError>({
    queryKey: QUERY_KEYS.PLAYLIST_DETAIL(playlistId),
    queryFn: () => sessionsApi.getPlaylist(playlistId),
    enabled: !!playlistId,
  });
}

export function usePlaylistsListQuery(page = 1, pageSize = 20) {
  return useQuery<ApiResponse<PlaylistsListResponse>, ApiError>({
    queryKey: [...QUERY_KEYS.PLAYLISTS_LIST, page, pageSize],
    queryFn: () => sessionsApi.listPlaylists(page, pageSize),
    staleTime: 30 * 1000,
  });
}
