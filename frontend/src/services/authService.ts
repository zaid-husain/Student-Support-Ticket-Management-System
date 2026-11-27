import { apiClient, setCsrfToken } from "./api";
import type { User, UserRole } from "../types";

export async function login(email: string, password: string): Promise<User> {
  const res = await apiClient.post("/auth/login", { email, password });
  const { user, csrfToken } = res.data.data;
  setCsrfToken(csrfToken);
  return user;
}

export async function register(
  name: string,
  email: string,
  password: string,
  confirmPassword: string,
  role: UserRole
): Promise<User> {
  const res = await apiClient.post("/auth/register", {
    name,
    email,
    password,
    confirmPassword,
    role,
  });
  const { user, csrfToken } = res.data.data;
  setCsrfToken(csrfToken);
  return user;
}

export async function logout(): Promise<void> {
  try {
    // Fetch fresh CSRF token first (needed after page refresh when memory is cleared)
    let csrfHeader: string | null = null;
    try {
      const csrfRes = await apiClient.get("/auth/csrf");
      csrfHeader = csrfRes.data?.data?.csrfToken || null;
    } catch {
      // Session expired — still clear local state in finally
    }

    if (!csrfHeader) {
      // No session on server — nothing to log out server-side
      return;
    }

    // Send CSRF token explicitly in header, bypassing the interceptor
    await apiClient.post("/auth/logout", {}, {
      headers: { "x-csrf-token": csrfHeader },
    });
  } finally {
    setCsrfToken(null);
  }
}

export async function fetchCurrentUser(): Promise<User | null> {
  try {
    const res = await apiClient.get("/auth/me");
    return res.data.data.user;
  } catch {
    return null;
  }
}

export async function refreshCsrfToken(): Promise<string | null> {
  try {
    const res = await apiClient.get("/auth/csrf");
    const token = res.data?.data?.csrfToken || null;
    setCsrfToken(token);
    return token;
  } catch {
    return null;
  }
}
