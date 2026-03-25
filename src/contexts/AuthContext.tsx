import {
  createContext,
  useContext,
  useMemo,
  useCallback,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useMeQuery } from "@/lib/api/endpoints/auth";
import { STORAGE_KEYS } from "@/lib/constants";
import type { UserResponse } from "@/types";

type AuthContextValue = {
  user: UserResponse | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  clearAuth: () => void;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const token = localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);

  const { data, isLoading, isError } = useMeQuery();

  const user = useMemo(() => {
    if (!token || isError || !data?.data) return null;
    return data.data;
  }, [token, isError, data]);

  const isAuthenticated = !!user;

  const clearAuth = useCallback(() => {
    localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
    queryClient.clear();
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({ user, isAuthenticated, isLoading: !!token && isLoading, clearAuth }),
    [user, isAuthenticated, isLoading, token, clearAuth]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
