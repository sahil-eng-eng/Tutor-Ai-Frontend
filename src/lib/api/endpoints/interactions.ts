import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axiosInstance from "@/lib/api/axios";
import { QUERY_KEYS, STORAGE_KEYS } from "@/lib/constants";
import env from "@/lib/env";
import type {
  ApiError,
  ApiResponse,
  HandRaiseRequest,
  HandRaiseResponse,
  DoubtResponse,
  ResolveDoubtRequest,
  LiveDoubtRequest,
  DoubtSSEEvent,
  PulseRecordRequest,
  PulseRecordResponse,
  PulseAdjustRequest,
  PulseAdjustResponse,
  PulseActivityRequest,
  PulseActivityResponse,
  PulseSummaryResponse,
  McqGenerateResponse,
  McqSubmitRequest,
  McqSubmitResponse,
  ChatRequest,
  ChatResponse,
} from "@/types";

// ── API FUNCTIONS ───────────────────────────────────────────

export const interactionsApi = {
  handRaise: (data: HandRaiseRequest) =>
    axiosInstance
      .post<ApiResponse<HandRaiseResponse>>("/interactions/hand-raise", data)
      .then((r) => r.data),

  submitDoubt: (formData: FormData) =>
    axiosInstance
      .post<ApiResponse<DoubtResponse>>("/interactions/doubts", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => r.data),

  getDoubts: (sessionId: string) =>
    axiosInstance
      .get<ApiResponse<DoubtResponse[]>>(`/interactions/doubts/${sessionId}`)
      .then((r) => r.data),

  resolveDoubt: (data: ResolveDoubtRequest) =>
    axiosInstance
      .post<ApiResponse<DoubtResponse>>("/interactions/doubts/resolve", data)
      .then((r) => r.data),

  recordPulse: (sessionId: string, data: PulseRecordRequest) =>
    axiosInstance
      .post<ApiResponse<PulseRecordResponse>>(
        `/interactions/pulse/${sessionId}/record`,
        data
      )
      .then((r) => r.data),

  adjustPulse: (sessionId: string, data: PulseAdjustRequest) =>
    axiosInstance
      .post<ApiResponse<PulseAdjustResponse>>(
        `/interactions/pulse/${sessionId}/adjust`,
        data
      )
      .then((r) => r.data),

  recordActivity: (sessionId: string, data: PulseActivityRequest) =>
    axiosInstance
      .post<ApiResponse<PulseActivityResponse>>(
        `/interactions/pulse/${sessionId}/activity`,
        data
      )
      .then((r) => r.data),

  getPulse: (sessionId: string) =>
    axiosInstance
      .get<ApiResponse<PulseSummaryResponse>>(
        `/interactions/pulse/${sessionId}`
      )
      .then((r) => r.data),

  generateMcq: (sessionId: string, topic: string) =>
    axiosInstance
      .post<ApiResponse<McqGenerateResponse>>(
        `/interactions/mcq/${sessionId}/generate`,
        null,
        { params: { topic } }
      )
      .then((r) => r.data),

  submitMcq: (data: McqSubmitRequest) =>
    axiosInstance
      .post<ApiResponse<McqSubmitResponse>>("/interactions/mcq/submit", data)
      .then((r) => r.data),

  sendChat: (data: ChatRequest) =>
    axiosInstance
      .post<ApiResponse<ChatResponse>>("/interactions/chat", data)
      .then((r) => r.data),

  /**
   * Stream a live doubt answer via Server-Sent Events (POST endpoint).
   * Calls the callback for every parsed SSE event until `doubt_end` or error.
   * Returns an abort function to cancel the stream early.
   */
  streamDoubtAnswer: (
    sessionId: string,
    data: LiveDoubtRequest,
    onEvent: (event: DoubtSSEEvent) => void,
  ): (() => void) => {
    const token = localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
    const controller = new AbortController();

    (async () => {
      try {
        const response = await fetch(
          `${env.API_BASE_URL}/interactions/doubts/${sessionId}/stream-answer${token ? `?token=${encodeURIComponent(token)}` : ""}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
            signal: controller.signal,
          }
        );

        if (!response.ok || !response.body) {
          onEvent({ type: "error", code: "fetch_failed", message: `HTTP ${response.status}` });
          return;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          // SSE format: lines starting with "data: "
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            if (line.startsWith("data: ")) {
              try {
                const parsed = JSON.parse(line.slice(6)) as DoubtSSEEvent;
                onEvent(parsed);
              } catch {
                // skip malformed line
              }
            }
          }
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          onEvent({ type: "error", code: "stream_error", message: (err as Error).message });
        }
      }
    })();

    return () => controller.abort();
  },
};

// ── REACT QUERY HOOKS ───────────────────────────────────────

export function useHandRaiseMutation() {
  return useMutation<ApiResponse<HandRaiseResponse>, ApiError, HandRaiseRequest>({
    mutationFn: interactionsApi.handRaise,
  });
}

export function useSubmitDoubtMutation() {
  const queryClient = useQueryClient();
  return useMutation<ApiResponse<DoubtResponse>, ApiError, FormData>({
    mutationFn: interactionsApi.submitDoubt,
    onSuccess: (data) => {
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.DOUBTS(data.data.session_id),
      });
    },
  });
}

export function useDoubtsQuery(sessionId: string) {
  return useQuery<ApiResponse<DoubtResponse[]>, ApiError>({
    queryKey: QUERY_KEYS.DOUBTS(sessionId),
    queryFn: () => interactionsApi.getDoubts(sessionId),
    enabled: !!sessionId,
  });
}

export function useResolveDoubtMutation() {
  return useMutation<ApiResponse<DoubtResponse>, ApiError, ResolveDoubtRequest>({
    mutationFn: interactionsApi.resolveDoubt,
  });
}

export function useRecordPulseMutation(sessionId: string) {
  const queryClient = useQueryClient();
  return useMutation<ApiResponse<PulseRecordResponse>, ApiError, PulseRecordRequest>({
    mutationFn: (data) => interactionsApi.recordPulse(sessionId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PULSE(sessionId) });
    },
  });
}

export function useAdjustPulseMutation(sessionId: string) {
  const queryClient = useQueryClient();
  return useMutation<ApiResponse<PulseAdjustResponse>, ApiError, PulseAdjustRequest>({
    mutationFn: (data) => interactionsApi.adjustPulse(sessionId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PULSE(sessionId) });
    },
  });
}

export function useRecordActivityMutation(sessionId: string) {
  const queryClient = useQueryClient();
  return useMutation<ApiResponse<PulseActivityResponse>, ApiError, PulseActivityRequest>({
    mutationFn: (data) => interactionsApi.recordActivity(sessionId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.PULSE(sessionId) });
    },
  });
}

export function usePulseQuery(sessionId: string) {
  return useQuery<ApiResponse<PulseSummaryResponse>, ApiError>({
    queryKey: QUERY_KEYS.PULSE(sessionId),
    queryFn: () => interactionsApi.getPulse(sessionId),
    enabled: !!sessionId,
    refetchInterval: 30 * 1000,
  });
}

export function useGenerateMcqMutation(sessionId: string) {
  return useMutation<ApiResponse<McqGenerateResponse>, ApiError, string>({
    mutationFn: (topic) => interactionsApi.generateMcq(sessionId, topic),
  });
}

export function useSubmitMcqMutation() {
  return useMutation<ApiResponse<McqSubmitResponse>, ApiError, McqSubmitRequest>({
    mutationFn: interactionsApi.submitMcq,
  });
}

export function useSendChatMutation() {
  return useMutation<ApiResponse<ChatResponse>, ApiError, ChatRequest>({
    mutationFn: interactionsApi.sendChat,
  });
}
