import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axiosInstance from "@/lib/api/axios";
import { QUERY_KEYS, STORAGE_KEYS } from "@/lib/constants";
import type {
  ApiError,
  ApiResponse,
  TokenResponse,
  RegisterRequest,
  LoginRequest,
  VerifyEmailRequest,
  ForgotPasswordRequest,
  ResetPasswordRequest,
  ChangePasswordRequest,
  UserResponse,
  UpdateProfileRequest,
  TwoFactorSetupResponse,
  TwoFactorCodeRequest,
  TwoFactorConfirmResponse,
  UserStatsResponse,
} from "@/types";

// ── API FUNCTIONS ───────────────────────────────────────────

export const authApi = {
  register: (data: RegisterRequest) =>
    axiosInstance
      .post<ApiResponse<TokenResponse>>("/auth/register", data)
      .then((r) => r.data),

  login: (data: LoginRequest) =>
    axiosInstance
      .post<ApiResponse<TokenResponse>>("/auth/login", data)
      .then((r) => r.data),

  logout: () =>
    axiosInstance
      .post<ApiResponse<null>>("/auth/logout")
      .then((r) => r.data),

  verifyEmail: (data: VerifyEmailRequest) =>
    axiosInstance
      .post<ApiResponse<{ is_verified: boolean }>>("/auth/verify", data)
      .then((r) => r.data),

  resendVerification: (email: string) =>
    axiosInstance
      .post<ApiResponse<null>>("/auth/resend-verification", { email })
      .then((r) => r.data),

  changePassword: (data: ChangePasswordRequest) =>
    axiosInstance
      .post<ApiResponse<null>>("/auth/change-password", data)
      .then((r) => r.data),

  forgotPassword: (data: ForgotPasswordRequest) =>
    axiosInstance
      .post<ApiResponse<{ message: string }>>("/auth/forgot-password", data)
      .then((r) => r.data),

  resetPassword: (data: ResetPasswordRequest) =>
    axiosInstance
      .post<ApiResponse<{ message: string }>>("/auth/reset-password", data)
      .then((r) => r.data),
};

// ── USER API FUNCTIONS ──────────────────────────────────────

export const userApi = {
  getMe: () =>
    axiosInstance
      .get<ApiResponse<UserResponse>>("/users/me")
      .then((r) => r.data),

  updateMe: (data: UpdateProfileRequest) =>
    axiosInstance
      .put<ApiResponse<UserResponse>>("/users/me", data)
      .then((r) => r.data),

  deactivateAccount: () =>
    axiosInstance
      .delete<ApiResponse<null>>("/users/me")
      .then((r) => r.data),

  getStats: () =>
    axiosInstance
      .get<ApiResponse<UserStatsResponse>>("/users/me/stats")
      .then((r) => r.data),
};

// ── 2FA API FUNCTIONS ───────────────────────────────────────

export const twoFactorApi = {
  setup: () =>
    axiosInstance
      .post<ApiResponse<TwoFactorSetupResponse>>("/users/me/2fa/setup")
      .then((r) => r.data),

  confirm: (data: TwoFactorCodeRequest) =>
    axiosInstance
      .post<ApiResponse<TwoFactorConfirmResponse>>("/users/me/2fa/confirm", data)
      .then((r) => r.data),

  disable: (data: TwoFactorCodeRequest) =>
    axiosInstance
      .post<ApiResponse<TwoFactorConfirmResponse>>("/users/me/2fa/disable", data)
      .then((r) => r.data),
};

// ── REACT QUERY HOOKS ───────────────────────────────────────

export function useLoginMutation() {
  const queryClient = useQueryClient();
  return useMutation<ApiResponse<TokenResponse>, ApiError, LoginRequest>({
    mutationFn: authApi.login,
    onSuccess: (data) => {
      localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, data.data.tokens.access_token);
      localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, data.data.tokens.refresh_token);
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.AUTH_ME });
    },
  });
}

export function useRegisterMutation() {
  const queryClient = useQueryClient();
  return useMutation<ApiResponse<TokenResponse>, ApiError, RegisterRequest>({
    mutationFn: authApi.register,
    onSuccess: (data) => {
      localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, data.data.tokens.access_token);
      localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, data.data.tokens.refresh_token);
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.AUTH_ME });
    },
  });
}

export function useLogoutMutation() {
  const queryClient = useQueryClient();
  return useMutation<ApiResponse<null>, ApiError, void>({
    mutationFn: authApi.logout,
    onSuccess: () => {
      localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
      localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
      queryClient.clear();
    },
  });
}

export function useVerifyEmailMutation() {
  const queryClient = useQueryClient();
  return useMutation<ApiResponse<{ is_verified: boolean }>, ApiError, VerifyEmailRequest>({
    mutationFn: authApi.verifyEmail,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.AUTH_ME });
    },
  });
}

export function useResendVerificationMutation() {
  return useMutation<ApiResponse<null>, ApiError, string>({
    mutationFn: authApi.resendVerification,
  });
}

export function useChangePasswordMutation() {
  return useMutation<ApiResponse<null>, ApiError, ChangePasswordRequest>({
    mutationFn: authApi.changePassword,
  });
}

export function useMeQuery() {
  return useQuery<ApiResponse<UserResponse>, ApiError>({
    queryKey: QUERY_KEYS.AUTH_ME,
    queryFn: userApi.getMe,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}

export function useUpdateProfileMutation() {
  const queryClient = useQueryClient();
  return useMutation<ApiResponse<UserResponse>, ApiError, UpdateProfileRequest>({
    mutationFn: userApi.updateMe,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.AUTH_ME });
    },
  });
}

export function useDeactivateAccountMutation() {
  return useMutation<ApiResponse<null>, ApiError, void>({
    mutationFn: userApi.deactivateAccount,
  });
}

export function useTwoFactorSetupMutation() {
  return useMutation<ApiResponse<TwoFactorSetupResponse>, ApiError, void>({
    mutationFn: twoFactorApi.setup,
  });
}

export function useTwoFactorConfirmMutation() {
  const queryClient = useQueryClient();
  return useMutation<ApiResponse<TwoFactorConfirmResponse>, ApiError, TwoFactorCodeRequest>({
    mutationFn: twoFactorApi.confirm,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.AUTH_ME });
    },
  });
}

export function useTwoFactorDisableMutation() {
  const queryClient = useQueryClient();
  return useMutation<ApiResponse<TwoFactorConfirmResponse>, ApiError, TwoFactorCodeRequest>({
    mutationFn: twoFactorApi.disable,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.AUTH_ME });
    },
  });
}

export function useForgotPasswordMutation() {
  return useMutation<ApiResponse<{ message: string }>, ApiError, ForgotPasswordRequest>({
    mutationFn: authApi.forgotPassword,
  });
}

export function useResetPasswordMutation() {
  return useMutation<ApiResponse<{ message: string }>, ApiError, ResetPasswordRequest>({
    mutationFn: authApi.resetPassword,
  });
}

export function useUserStatsQuery() {
  return useQuery<ApiResponse<UserStatsResponse>, ApiError>({
    queryKey: QUERY_KEYS.USER_STATS,
    queryFn: userApi.getStats,
    staleTime: 5 * 60 * 1000,
  });
}
