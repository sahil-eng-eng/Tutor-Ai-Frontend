import { useQuery } from "@tanstack/react-query";
import axiosInstance from "@/lib/api/axios";
import { QUERY_KEYS } from "@/lib/constants";
import type {
  ApiError,
  ApiResponse,
  BoardResponse,
  SubjectResponse,
  ChapterResponse,
  TopicResponse,
  QuestionBankResponse,
} from "@/types";

// ── API FUNCTIONS ───────────────────────────────────────────

export const curriculumApi = {
  getBoards: (boardType?: string) =>
    axiosInstance
      .get<ApiResponse<BoardResponse[]>>("/curriculum/boards", {
        params: boardType ? { board_type: boardType } : undefined,
      })
      .then((r) => r.data),

  getBoardDetail: (boardId: string) =>
    axiosInstance
      .get<ApiResponse<BoardResponse>>(`/curriculum/boards/${boardId}`)
      .then((r) => r.data),

  getSubjects: (boardId: string, grade?: string, semester?: string) =>
    axiosInstance
      .get<ApiResponse<SubjectResponse[]>>(
        `/curriculum/boards/${boardId}/subjects`,
        { params: { grade, semester } }
      )
      .then((r) => r.data),

  getChapters: (subjectId: string) =>
    axiosInstance
      .get<ApiResponse<ChapterResponse[]>>(
        `/curriculum/subjects/${subjectId}/chapters`
      )
      .then((r) => r.data),

  getTopics: (chapterId: string) =>
    axiosInstance
      .get<ApiResponse<TopicResponse[]>>(
        `/curriculum/chapters/${chapterId}/topics`
      )
      .then((r) => r.data),

  getQuestionBanks: (topicId?: string) =>
    axiosInstance
      .get<ApiResponse<QuestionBankResponse[]>>("/curriculum/question-banks", {
        params: topicId ? { topic_id: topicId } : undefined,
      })
      .then((r) => r.data),
};

// ── REACT QUERY HOOKS ───────────────────────────────────────

export function useBoardsQuery(boardType?: string) {
  return useQuery<ApiResponse<BoardResponse[]>, ApiError>({
    queryKey: [...QUERY_KEYS.BOARDS, boardType],
    queryFn: () => curriculumApi.getBoards(boardType),
    staleTime: 10 * 60 * 1000,
  });
}

export function useBoardDetailQuery(boardId: string) {
  return useQuery<ApiResponse<BoardResponse>, ApiError>({
    queryKey: QUERY_KEYS.BOARD_DETAIL(boardId),
    queryFn: () => curriculumApi.getBoardDetail(boardId),
    enabled: !!boardId,
    staleTime: 10 * 60 * 1000,
  });
}

export function useSubjectsQuery(boardId: string, grade?: string, semester?: string) {
  return useQuery<ApiResponse<SubjectResponse[]>, ApiError>({
    queryKey: [...QUERY_KEYS.SUBJECTS(boardId), grade, semester],
    queryFn: () => curriculumApi.getSubjects(boardId, grade, semester),
    enabled: !!boardId,
    staleTime: 10 * 60 * 1000,
  });
}

export function useChaptersQuery(subjectId: string) {
  return useQuery<ApiResponse<ChapterResponse[]>, ApiError>({
    queryKey: QUERY_KEYS.CHAPTERS(subjectId),
    queryFn: () => curriculumApi.getChapters(subjectId),
    enabled: !!subjectId,
    staleTime: 10 * 60 * 1000,
  });
}

export function useTopicsQuery(chapterId: string) {
  return useQuery<ApiResponse<TopicResponse[]>, ApiError>({
    queryKey: QUERY_KEYS.TOPICS(chapterId),
    queryFn: () => curriculumApi.getTopics(chapterId),
    enabled: !!chapterId,
    staleTime: 10 * 60 * 1000,
  });
}

export function useQuestionBanksQuery(topicId?: string) {
  return useQuery<ApiResponse<QuestionBankResponse[]>, ApiError>({
    queryKey: [...QUERY_KEYS.QUESTION_BANKS, topicId],
    queryFn: () => curriculumApi.getQuestionBanks(topicId),
    staleTime: 5 * 60 * 1000,
  });
}
