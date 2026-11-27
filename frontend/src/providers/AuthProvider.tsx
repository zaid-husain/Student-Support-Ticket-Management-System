import React, { createContext, useContext, useCallback, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { User, UserRole } from "../types";
import * as authService from "../services/authService";

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (
    name: string,
    email: string,
    password: string,
    confirmPassword: string,
    role: UserRole
  ) => Promise<User>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const queryClient = useQueryClient();

  const { data: user = null, isLoading } = useQuery({
    queryKey: ["auth", "me"],
    queryFn: authService.fetchCurrentUser,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  // Restore CSRF token when session is restored on page refresh
  useEffect(() => {
    if (user) {
      authService.refreshCsrfToken();
    }
  }, [user?.id]);

  const login = useCallback(
    async (email: string, password: string) => {
      queryClient.clear();
      const loggedInUser = await authService.login(email, password);
      queryClient.setQueryData(["auth", "me"], loggedInUser);
      return loggedInUser;
    },
    [queryClient]
  );

  const register = useCallback(
    async (
      name: string,
      email: string,
      password: string,
      confirmPassword: string,
      role: UserRole
    ) => {
      queryClient.clear();
      const newUser = await authService.register(name, email, password, confirmPassword, role);
      queryClient.setQueryData(["auth", "me"], newUser);
      return newUser;
    },
    [queryClient]
  );

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      // authService.logout already clears the CSRF token in its own finally.
      // Clear React Query cache and user state here.
      queryClient.clear();
      queryClient.setQueryData(["auth", "me"], null);
    }
  }, [queryClient]);

  return (
    <AuthContext.Provider value={{ user, isLoading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
