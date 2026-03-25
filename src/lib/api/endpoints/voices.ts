import { useQuery } from "@tanstack/react-query";
import axiosInstance from "@/lib/api/axios";
import { QUERY_KEYS } from "@/lib/constants";
import type { ApiError, ApiResponse, VoiceProfileResponse } from "@/types";

// ── API FUNCTIONS ───────────────────────────────────────────

export const voicesApi = {
  listVoices: (language?: string) =>
    axiosInstance
      .get<ApiResponse<VoiceProfileResponse[]>>("/voices", {
        params: language ? { language } : undefined,
      })
      .then((r) => r.data),

  getVoiceDetail: (voiceId: string) =>
    axiosInstance
      .get<ApiResponse<VoiceProfileResponse>>(`/voices/${voiceId}`)
      .then((r) => r.data),
};

// ── REACT QUERY HOOKS ───────────────────────────────────────

export function useVoicesListQuery(language?: string) {
  return useQuery<ApiResponse<VoiceProfileResponse[]>, ApiError>({
    queryKey: [...QUERY_KEYS.VOICES, language],
    queryFn: () => voicesApi.listVoices(language),
    staleTime: 10 * 60 * 1000,
  });
}

export function useVoiceDetailQuery(voiceId: string) {
  return useQuery<ApiResponse<VoiceProfileResponse>, ApiError>({
    queryKey: QUERY_KEYS.VOICE_DETAIL(voiceId),
    queryFn: () => voicesApi.getVoiceDetail(voiceId),
    enabled: !!voiceId,
    staleTime: 10 * 60 * 1000,
  });
}
