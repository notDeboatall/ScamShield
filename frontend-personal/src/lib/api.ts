import type {
  AnalyzeRequest,
  AnalyzeResponse,
  AppErrorKind,
  HistoryItem,
  SampleItem,
} from "./types";

const DEFAULT_BASE_URL = "http://127.0.0.1:8000";
const REQUEST_TIMEOUT_MS = 10_000;

export class ApiError extends Error {
  readonly kind: AppErrorKind;
  readonly status?: number;

  constructor(kind: AppErrorKind, message: string, status?: number) {
    super(message);
    this.name = "ApiError";
    this.kind = kind;
    this.status = status;
  }
}

export function getApiBaseUrl(): string {
  const envUrl = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  return (envUrl || DEFAULT_BASE_URL).replace(/\/+$/, "");
}

async function requestJson<T>(
  path: string,
  init: RequestInit = {},
  fetchImpl: typeof fetch = fetch,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetchImpl(`${getApiBaseUrl()}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(init.headers ?? {}),
      },
    });
  } catch {
    throw new ApiError("offline", "Could not reach the ScamShield backend.");
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 429) {
    throw new ApiError("rate_limited", "Too many checks in one minute.", 429);
  }
  if (response.status === 422) {
    throw new ApiError("validation", "Input was rejected by the checker.", 422);
  }
  if (!response.ok) {
    throw new ApiError(
      "server",
      `Checker returned HTTP ${response.status}.`,
      response.status,
    );
  }

  try {
    return (await response.json()) as T;
  } catch {
    throw new ApiError("server", "Received an unreadable response from the backend.");
  }
}

export function fetchHealth(fetchImpl?: typeof fetch): Promise<{ status: string }> {
  return requestJson<{ status: string }>("/api/v1/health", {}, fetchImpl);
}

export function fetchSamples(fetchImpl?: typeof fetch): Promise<SampleItem[]> {
  return requestJson<SampleItem[]>("/api/v1/samples", {}, fetchImpl);
}

export function fetchHistory(
  limit = 20,
  offset = 0,
  fetchImpl?: typeof fetch,
): Promise<HistoryItem[]> {
  const params = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  return requestJson<HistoryItem[]>(`/api/v1/history?${params.toString()}`, {}, fetchImpl);
}

export function analyzeInput(
  payload: AnalyzeRequest,
  fetchImpl?: typeof fetch,
): Promise<AnalyzeResponse> {
  return requestJson<AnalyzeResponse>(
    "/api/v1/analyze",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    fetchImpl,
  );
}
