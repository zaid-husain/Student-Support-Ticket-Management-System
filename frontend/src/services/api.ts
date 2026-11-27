import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api";

let csrfToken: string | null = null;
let csrfPromise: Promise<string | null> | null = null;

export function setCsrfToken(token: string | null): void {
  csrfToken = token;
}

export function getStoredCsrfToken(): string | null {
  return csrfToken;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 15000,
});

async function ensureCsrfToken(): Promise<string | null> {
  if (csrfToken) return csrfToken;
  if (!csrfPromise) {
    csrfPromise = apiClient
      .get("/auth/csrf")
      .then((res) => {
        const token = res.data?.data?.csrfToken || null;
        csrfToken = token;
        return token;
      })
      .catch(() => null)
      .finally(() => {
        csrfPromise = null;
      });
  }
  return csrfPromise;
}

apiClient.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    const method = (config.method || "get").toUpperCase();
    const isMutation = ["POST", "PUT", "PATCH", "DELETE"].includes(method);
    const isLogin = config.url?.includes("/auth/login");
    const isRegister = config.url?.includes("/auth/register");
    const isLogout = config.url?.includes("/auth/logout");

    if (isMutation && !isLogin && !isRegister && !isLogout) {
      const token = await ensureCsrfToken();
      if (token) {
        config.headers.set("x-csrf-token", token);
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

export interface ApiErrorInfo {
  message: string;
  code?: string;
  status?: number;
  errors?: Array<{ field: string; message: string }>;
}

export function parseApiError(err: unknown): ApiErrorInfo {
  if (axios.isAxiosError(err)) {
    const axiosErr = err as AxiosError<{
      message?: string;
      code?: string;
      errors?: Array<{ field: string; message: string }>;
    }>;
    if (axiosErr.response?.data) {
      return {
        message:
          axiosErr.response.data.message || "Request failed. Please try again.",
        code: axiosErr.response.data.code,
        status: axiosErr.response.status,
        errors: axiosErr.response.data.errors,
      };
    }
    if (axiosErr.code === "ECONNABORTED") {
      return { message: "Request timed out. Please try again." };
    }
    return { message: "Network error. Please check your connection." };
  }
  if (err instanceof Error) {
    return { message: err.message };
  }
  return { message: "An unexpected error occurred." };
}
