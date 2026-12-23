import { API_URL } from "../config";

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

function extractError(data: unknown, status: number): string {
  if (typeof data === "string" && data.trim()) {
    return data;
  }
  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    if (typeof record.detail === "string") {
      return record.detail;
    }
    if (Array.isArray(record.detail)) {
      return record.detail.map(String).join("; ");
    }
    const messages: string[] = [];
    for (const [field, value] of Object.entries(record)) {
      if (Array.isArray(value)) {
        messages.push(`${field}: ${value.map(String).join(", ")}`);
      } else if (typeof value === "string") {
        messages.push(`${field}: ${value}`);
      } else if (value && typeof value === "object") {
        messages.push(`${field}: ${JSON.stringify(value)}`);
      }
    }
    if (messages.length) {
      return messages.join("; ");
    }
  }
  return `Ошибка запроса (${status})`;
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  if (typeof error === "string") {
    return error;
  }
  return "Неизвестная ошибка";
}

const AUTH_STORAGE_KEY = "auth_token";

export type TokenApplyResult = "saved" | "remembered" | "cleared";

export function clearAuthTokens(): void {
  window.sessionStorage.removeItem(AUTH_STORAGE_KEY);
  window.localStorage.removeItem(AUTH_STORAGE_KEY);
}

export function getAuthToken(): string | null {
  const sessionToken = window.sessionStorage.getItem(AUTH_STORAGE_KEY);
  if (sessionToken) {
    return sessionToken;
  }
  const localToken = window.localStorage.getItem(AUTH_STORAGE_KEY);
  if (localToken) {
    window.sessionStorage.setItem(AUTH_STORAGE_KEY, localToken);
    return localToken;
  }
  return null;
}

export function initAuthToken(): void {
  if (window.location.pathname === "/token") {
    return;
  }
  getAuthToken();
}

export function applyAuthTokenFromQuery(search: string = window.location.search): TokenApplyResult {
  const params = new URLSearchParams(search);
  const token = params.get("auth_token");
  if (!token) {
    clearAuthTokens();
    return "cleared";
  }
  window.sessionStorage.setItem(AUTH_STORAGE_KEY, token);
  if (params.has("remember")) {
    window.localStorage.setItem(AUTH_STORAGE_KEY, token);
    return "remembered";
  }
  window.localStorage.removeItem(AUTH_STORAGE_KEY);
  return "saved";
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (init.body !== undefined && init.body !== null && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const token = getAuthToken();
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Token ${token}`);
  }

  const response = await fetch(`${API_URL}${path}`, { ...init, headers });
  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!response.ok) {
    throw new ApiError(response.status, extractError(data, response.status));
  }
  return data as T;
}
