import { useMutation, useQuery } from "@tanstack/react-query";
import axiosInstance from "@/lib/api/axios";
import { QUERY_KEYS } from "@/lib/constants";
import type { ApiError, ApiResponse, MaterialResponse, PaginatedMaterialsResponse } from "@/types";

// ── API FUNCTIONS ───────────────────────────────────────────

export const materialsApi = {
  upload: (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return axiosInstance
      .post<ApiResponse<MaterialResponse>>("/materials/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => r.data);
  },

  list: (page = 1, pageSize = 20) =>
    axiosInstance
      .get<ApiResponse<PaginatedMaterialsResponse>>("/materials", {
        params: { page, page_size: pageSize },
      })
      .then((r) => r.data),

  getDetail: (materialId: string) =>
    axiosInstance
      .get<ApiResponse<MaterialResponse>>(`/materials/${materialId}`)
      .then((r) => r.data),

  delete: (materialId: string) =>
    axiosInstance
      .delete<ApiResponse<{ id: string }>>(`/materials/${materialId}`)
      .then((r) => r.data),
};

// ── REACT QUERY HOOKS ───────────────────────────────────────

export function useMaterialsListQuery(page = 1, pageSize = 20) {
  return useQuery<ApiResponse<PaginatedMaterialsResponse>, ApiError>({
    queryKey: [...QUERY_KEYS.MATERIALS, page, pageSize],
    queryFn: () => materialsApi.list(page, pageSize),
    staleTime: 5 * 60 * 1000,
  });
}

export function useMaterialDetailQuery(materialId: string) {
  return useQuery<ApiResponse<MaterialResponse>, ApiError>({
    queryKey: QUERY_KEYS.MATERIAL_DETAIL(materialId),
    queryFn: () => materialsApi.getDetail(materialId),
    enabled: !!materialId,
    staleTime: 5 * 60 * 1000,
  });
}

export function useUploadMaterialMutation() {
  return useMutation<ApiResponse<MaterialResponse>, ApiError, File>({
    mutationFn: materialsApi.upload,
  });
}

export function useDeleteMaterialMutation() {
  return useMutation<ApiResponse<{ id: string }>, ApiError, string>({
    mutationFn: materialsApi.delete,
  });
}
