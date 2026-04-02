import { useMutation } from "@tanstack/react-query";
import axiosInstance from "@/lib/api/axios";
import type {
  ApiError,
  ApiResponse,
  SpeechEnrichRequest,
  SpeechEnrichResponse,
  VoiceParamsRequest,
  VoiceParamsResponse,
} from "@/types";

// ── API FUNCTIONS ───────────────────────────────────────────

export const speechApi = {
  enrich: (data: SpeechEnrichRequest) =>
    axiosInstance
      .post<ApiResponse<SpeechEnrichResponse>>("/speech/enrich", data)
      .then((r) => r.data),

  getVoiceParams: (data: VoiceParamsRequest) =>
    axiosInstance
      .post<ApiResponse<VoiceParamsResponse>>("/speech/voice-params", data)
      .then((r) => r.data),

  toHinglish: (texts: string[]) =>
    axiosInstance
      .post<ApiResponse<{ texts: string[] }>>("/speech/to-hinglish", { texts })
      .then((r) => r.data),
};

// ── REACT QUERY HOOKS ───────────────────────────────────────

export function useSpeechEnrichMutation() {
  return useMutation<ApiResponse<SpeechEnrichResponse>, ApiError, SpeechEnrichRequest>({
    mutationFn: speechApi.enrich,
  });
}

export function useVoiceParamsMutation() {
  return useMutation<ApiResponse<VoiceParamsResponse>, ApiError, VoiceParamsRequest>({
    mutationFn: speechApi.getVoiceParams,
  });
}
