import type { ApiError, ApiErrorResponse } from "@/types/api";
import type { AccessTokenRefreshResponse } from "@/types/auth";

import { ApiClientError } from "@/lib/api/api-error";
import { authStorage } from "@/utils/auth-storage";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api";

export const AUTH_SESSION_EXPIRED_EVENT = "auth:session-expired";

type RequestOptions = Omit<RequestInit, "body"> & {
  body?: unknown;
  skipAuthRefresh?: boolean;
  expectedAccountId?: string;
};

const NON_REFRESHABLE_ENDPOINTS = new Set([
  "/auth/login",
  "/auth/register",
  "/auth/register/resend-otp",
  "/auth/register/verify-otp",
  "/auth/refresh",
  "/auth/logout",
  "/auth/forgot-password",
  "/auth/forgot-password/resend-otp",
  "/auth/forgot-password/verify-otp",
  "/auth/reset-password",
  "/chat/ai/guest/session",
  "/chat/ai/guest/messages",
]);

let refreshPromise: Promise<string | null> | null = null;

function shouldAttemptRefresh(endpoint: string, skipAuthRefresh?: boolean): boolean {
  if (skipAuthRefresh) return false;
  if (!authStorage.getToken() && !authStorage.getUser()) return false;
  const cleanPath = endpoint.split("?")[0] || endpoint;
  return !NON_REFRESHABLE_ENDPOINTS.has(cleanPath);
}

function notifySessionExpired(): void {
  authStorage.clearAuth();
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(AUTH_SESSION_EXPIRED_EVENT));
  }
}

/**
 * Gọi POST /api/auth/refresh dựa trên HttpOnly Cookie.
 * Đảm bảo tại một thời điểm chỉ có tối đa 1 request refresh chạy (Single-Flight).
 */
export async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const response = await fetch(`${API_URL}/auth/refresh`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
      });

      if (!response.ok) {
        return null;
      }

      const data = (await response.json()) as AccessTokenRefreshResponse;
      if (data?.accessToken) {
        authStorage.setToken(data.accessToken);
        return data.accessToken;
      }

      return null;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

function normalizeApiError(
  status: number,
  errorResponse?: ApiErrorResponse,
): { message: string; error?: ApiError } {
  let message = errorResponse?.message || `Lỗi máy chủ (${status})`;

  if (
    status === 429 &&
    typeof errorResponse?.lockRemainingSeconds === "number" &&
    errorResponse.lockRemainingSeconds > 0
  ) {
    message = `${message} (Vui lòng thử lại sau ${errorResponse.lockRemainingSeconds} giây)`;
  }

  const topLevelCode =
    typeof errorResponse?.code === "string" && errorResponse.code.trim()
      ? errorResponse.code.trim()
      : undefined;
  const rawError = errorResponse?.error;
  const normalizedError: ApiError | undefined =
    typeof rawError === "object" && rawError !== null
      ? rawError
      : topLevelCode
        ? { code: topLevelCode, details: errorResponse?.lockRemainingSeconds }
        : typeof rawError === "string"
          ? { code: rawError, details: errorResponse?.lockRemainingSeconds }
          : undefined;

  return { message, error: normalizedError };
}

async function request<T>(
  endpoint: string,
  options: RequestOptions = {},
  isRetry = false,
): Promise<T> {
  const { skipAuthRefresh, expectedAccountId, ...fetchOptions } = options;
  const token = authStorage.getToken();
  if (expectedAccountId !== undefined && authStorage.getAccountId(token) !== expectedAccountId) {
    throw new ApiClientError(0, "Tài khoản đăng nhập đã thay đổi.", { code: "ACCOUNT_CHANGED" });
  }

  const isFormData =
    typeof FormData !== "undefined" && fetchOptions.body instanceof FormData;

  const headers: Record<string, string> = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(fetchOptions.headers as Record<string, string>),
  };

  if (token && !headers["Authorization"]) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}${endpoint}`, {
      ...fetchOptions,
      headers,
      body:
        fetchOptions.body !== undefined
          ? isFormData
            ? (fetchOptions.body as FormData)
            : JSON.stringify(fetchOptions.body)
          : undefined,
      credentials: "include",
    });
  } catch (netErr: unknown) {
    const errorDetails = netErr instanceof Error ? netErr.message : String(netErr);
    throw new ApiClientError(
      0,
      "Không thể kết nối đến máy chủ. Vui lòng kiểm tra lại dịch vụ backend (http://localhost:8080).",
      { code: "NETWORK_ERROR", details: errorDetails }
    );
  }

  if (
    response.status === 401 &&
    !isRetry &&
    shouldAttemptRefresh(endpoint, skipAuthRefresh)
  ) {
    const newAccessToken = await refreshAccessToken();
    if (newAccessToken) {
      const nextHeaders = { ...(fetchOptions.headers as Record<string, string>) };
      delete nextHeaders["Authorization"];
      return request<T>(
        endpoint,
        { ...options, headers: nextHeaders },
        true,
      );
    }

    notifySessionExpired();
  }

  let body: unknown;
  const contentType = response.headers.get("content-type");
  if (contentType && contentType.includes("application/json")) {
    try {
      body = await response.json();
    } catch {
      throw new ApiClientError(
        response.status,
        `Phản hồi từ máy chủ không hợp lệ (${response.status})`,
        { code: "INVALID_JSON_RESPONSE" }
      );
    }
  } else {
    const text = await response.text();
    if (!response.ok) {
      throw new ApiClientError(
        response.status,
        text || `Yêu cầu thất bại với mã lỗi ${response.status}`,
        { code: "HTTP_ERROR" }
      );
    }
    return text as unknown as T;
  }

  const isFailedResponse =
    !response.ok ||
    (typeof body === "object" &&
      body !== null &&
      "success" in body &&
      (body as { success?: boolean }).success === false);

  if (isFailedResponse) {
    const errorResponse = body as ApiErrorResponse | undefined;
    const { message, error } = normalizeApiError(response.status, errorResponse);

    throw new ApiClientError(
      response.status,
      message,
      error,
      errorResponse?.timestamp,
      errorResponse && typeof errorResponse === "object" && "resendAvailableInSeconds" in errorResponse
        ? errorResponse
        : errorResponse?.lockRemainingSeconds,
    );
  }

  return body as T;

}

export interface BlobDownloadResult {
  blob: Blob;
  filename: string | null;
  allowDownload?: boolean;
}

function extractFilenameFromContentDisposition(header: string | null): string | null {
  if (!header) return null;

  const utf8Match = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(header);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim().replace(/^"|"$/g, ""));
    } catch {
      return utf8Match[1].trim().replace(/^"|"$/g, "");
    }
  }

  const asciiMatch = /filename\s*=\s*"?([^";]+)"?/i.exec(header);
  if (asciiMatch?.[1]) {
    return asciiMatch[1].trim();
  }

  return null;
}

async function requestBlob(
  endpoint: string,
  options: Omit<RequestInit, "body" | "method"> = {},
  isRetry = false,
): Promise<BlobDownloadResult> {
  const token = authStorage.getToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };

  if (token && !headers["Authorization"]) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      method: "GET",
      headers,
      credentials: "include",
    });
  } catch (netErr: unknown) {
    const errorDetails = netErr instanceof Error ? netErr.message : String(netErr);
    throw new ApiClientError(
      0,
      "Không thể kết nối đến máy chủ. Vui lòng kiểm tra lại dịch vụ backend (http://localhost:8080).",
      { code: "NETWORK_ERROR", details: errorDetails }
    );
  }

  if (response.status === 401 && !isRetry && shouldAttemptRefresh(endpoint)) {
    const newAccessToken = await refreshAccessToken();
    if (newAccessToken) {
      const nextHeaders = { ...(options.headers as Record<string, string>) };
      delete nextHeaders["Authorization"];
      return requestBlob(endpoint, { ...options, headers: nextHeaders }, true);
    }

    notifySessionExpired();
  }

  if (!response.ok) {
    const contentType = response.headers.get("content-type");
    if (contentType && contentType.includes("application/json")) {
      try {
        const errBody = (await response.json()) as ApiErrorResponse;
        const { message, error } = normalizeApiError(response.status, errBody);
        throw new ApiClientError(
          response.status,
          message,
          error,
          errBody?.timestamp,
          errBody?.lockRemainingSeconds,
        );
      } catch (err) {
        if (err instanceof ApiClientError) throw err;
      }
    }
    const text = await response.text().catch(() => "");
    throw new ApiClientError(
      response.status,
      text || `Tải tài liệu thất bại với mã lỗi ${response.status}`,
      { code: "HTTP_ERROR" }
    );
  }

  const blob = await response.blob();
  const filename = extractFilenameFromContentDisposition(
    response.headers.get("content-disposition")
  );
  const allowDownloadHeader = response.headers.get("x-allow-download");
  const allowDownload =
    allowDownloadHeader === null
      ? undefined
      : allowDownloadHeader.toLowerCase() === "true";
  return { blob, filename, allowDownload };
}

export const apiClient = {
  // Get
  get<T>(
    endpoint: string,
    options?: RequestOptions,
  ) {
    return request<T>(endpoint, {
      ...options,
      method: "GET",
    });
  },

  getBlob(
    endpoint: string,
    options?: Omit<RequestInit, "body" | "method">,
  ) {
    return requestBlob(endpoint, options);
  },

  // Post
  post<T>(
    endpoint: string,
    body?: unknown,
    options?: RequestOptions,
  ) {
    return request<T>(endpoint, {
      ...options,
      method: "POST",
      body,
    });
  },

  // Put
  put<T>(
    endpoint: string,
    body?: unknown,
    options?: RequestOptions,
  ) {
    return request<T>(endpoint, {
      ...options,
      method: "PUT",
      body,
    });
  },

  // Patch
  patch<T>(
    endpoint: string,
    body?: unknown,
    options?: RequestOptions,
  ) {
    return request<T>(endpoint, {
      ...options,
      method: "PATCH",
      body,
    });
  },

  // Delete
  delete<T>(
    endpoint: string,
    options?: RequestOptions,
  ) {
    return request<T>(endpoint, {
      ...options,
      method: "DELETE",
    });
  },
};