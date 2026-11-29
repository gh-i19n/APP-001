import axios, {
  AxiosError,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";

import { bffClient } from "@/infrastructure/http/bff-client";
import { tokenManager } from "@/infrastructure/http/token-manager";
import { requiredPublicEnv } from "@eventorch/config/public-environment";

export const BASE_URL = requiredPublicEnv(
  "NEXT_PUBLIC_API_URL",
  process.env.NEXT_PUBLIC_API_URL,
);
const AUTHENTICATION_ENDPOINT_PREFIX = "/api/v1/authentication/";

const http = axios.create({
  baseURL: BASE_URL,
  timeoutErrorMessage: "Waiting for too long...Aborted!",
  headers: { "Content-Type": "application/json" },
});

const redirectToLogin = () => {
  if (typeof window === "undefined") return;
  if (window.location.pathname !== "/login") {
    window.location.replace("/login");
  }
};

const isAuthenticationEndpoint = (url?: string): boolean => {
  if (!url) return false;
  return url.startsWith(AUTHENTICATION_ENDPOINT_PREFIX);
};

http.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    if (!isAuthenticationEndpoint(config.url)) {
      const accessToken = await tokenManager.getAccessToken();
      if (accessToken) {
        config.headers.Authorization = `Bearer ${accessToken}`;
      }
    }
    // Let the browser set Content-Type (with boundary) for multipart requests
    if (config.data instanceof FormData) {
      config.headers.delete("Content-Type");
    }
    return config;
  },
  (error: AxiosError) => Promise.reject(error),
);

/**
 * Response interceptor — on 401, attempt a token refresh via the BFF Route Handler.
 * If the refresh also fails, clear the session cookies and redirect to /login.
 * The _retried guard prevents infinite retry loops.
 */
http.interceptors.response.use(
  (response: AxiosResponse) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & {
      _retried?: boolean;
    };

    if (
      error.response?.status === 401 &&
      !isAuthenticationEndpoint(originalRequest?.url) &&
      !originalRequest._retried
    ) {
      originalRequest._retried = true;

      const newToken = await tokenManager.refreshAccessToken();
      if (newToken) {
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return http(originalRequest);
      }

      // Refresh failed — clear server-side cookies then navigate to login
      tokenManager.invalidate();
      bffClient.deleteQuiet("auth/session");
      redirectToLogin();
    }

    return Promise.reject(error);
  },
);

export default http;
